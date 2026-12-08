import { useSyncExternalStore } from 'react'
import type { BaselineTest, ProgramDef, Rating, SessionLog, SetLog, SymptomLog } from '@/domain/types'
import { platform } from '@/platform'
import { defaultState, store, type AppState } from './store'
import { supabase } from './supabase'

// Local-first sync. Every write lands in IndexedDB first (so workouts work
// offline); when the user is signed in, this pushes anything changed since the
// last sync and pulls rows from other devices. Last write wins per row.
//
// First sign-in on a device with guest data = merge: the guest rows are
// uploaded into the account, then the account's rows are pulled down.

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline'
let status: SyncStatus = supabase ? 'idle' : 'off'
let lastError: string | null = null
const listeners = new Set<() => void>()
const setStatus = (s: SyncStatus, err: string | null = null) => {
  status = s
  lastError = err
  listeners.forEach((l) => l())
}

export function useSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}
export const syncError = () => lastError

const needsPush = (r: { updatedAt: string; syncedAt?: string }) => !r.syncedAt || r.updatedAt > r.syncedAt
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone

let running: Promise<void> | null = null

export function syncNow(): Promise<void> {
  if (!supabase) return Promise.resolve()
  running ??= doSync().finally(() => (running = null))
  return running
}

async function doSync() {
  const sb = supabase!
  if (typeof navigator !== 'undefined' && !navigator.onLine) return setStatus('offline')
  const { data: auth } = await sb.auth.getSession()
  const user = auth.session?.user
  if (!user) return setStatus('idle')
  setStatus('syncing')
  try {
    // Local data belongs to a different account: start clean for this one.
    if (store.get().userId && store.get().userId !== user.id) {
      const fresh = defaultState()
      store.set(() => ({ ...fresh, onboarded: true, userId: user.id }), { dirty: false })
    }
    await push(user.id)
    await pull(user.id)
    store.set((s) => ({ ...s, userId: user.id, lastSyncAt: new Date().toISOString() }), { dirty: false })
    setStatus('idle')
  } catch (e) {
    console.warn('Sync failed', e)
    setStatus('error', e instanceof Error ? e.message : String(e))
  }
}

function check<T>(res: { error: { message: string } | null; data?: unknown }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

async function push(userId: string) {
  const sb = supabase!
  const s = store.get()
  const now = new Date().toISOString()

  check(
    await sb.from('profiles').upsert({
      id: userId,
      settings: s.settings,
      timezone: tz(),
      onboarded: s.onboarded,
      rhythm_best: s.rhythmBest,
      updated_at: s.settingsUpdatedAt ?? now,
    }),
  )

  check(
    await sb.from('user_program_state').upsert({
      user_id: userId,
      program_id: s.program.programId,
      level: s.program.level,
      good_streak: s.program.goodStreak,
      started_at: s.program.startedAt,
      last_progression_at: s.program.lastProgressionAt ?? null,
      last_change: s.program.lastChange ?? null,
      discomfort_at: s.program.discomfortAt,
      safety_notice_at: s.safetyNoticeAt ?? null,
      updated_at: s.program.lastChange?.at ?? s.program.startedAt,
    }),
  )

  const sessions = s.sessions.filter(needsPush)
  if (sessions.length) {
    check(await sb.from('sessions').upsert(sessions.map((x) => sessionRow(x, userId))))
    const sets = sessions.flatMap((x) => x.sets.map((st) => setRow(st, x.id, userId)))
    if (sets.length) check(await sb.from('session_sets').upsert(sets, { onConflict: 'session_id,block_index,set_index' }))
  }

  const baselines = s.baselines.filter(needsPush)
  if (baselines.length)
    check(
      await sb.from('baseline_tests').upsert(
        baselines.map((b) => ({ id: b.id, user_id: userId, taken_at: b.takenAt, longest_hold_s: b.longestHoldSeconds, flicks_10s: b.flicksIn10s, updated_at: b.updatedAt })),
      ),
    )

  const symptoms = s.symptoms.filter(needsPush)
  if (symptoms.length)
    check(
      await sb.from('symptom_logs').upsert(
        symptoms.map((x) => ({
          id: x.id,
          user_id: userId,
          date: x.date,
          leaks: x.leaks,
          urgency: x.urgency,
          confidence: x.confidence,
          custom: x.custom ?? null,
          custom_name: s.settings.customMetric || null,
          note: x.note ?? null,
          updated_at: x.updatedAt,
        })),
        { onConflict: 'user_id,date' },
      ),
    )

  const ach = Object.entries(s.achievements)
  if (ach.length) check(await sb.from('achievements').upsert(ach.map(([id, at]) => ({ user_id: userId, achievement_id: id, earned_at: at }))))

  if (s.customPrograms.length)
    check(
      await sb.from('programs').upsert(
        s.customPrograms.map((p) => ({ id: p.id, owner_id: userId, name: p.name, tagline: p.tagline, description: p.description, definition: p, is_builtin: false, updated_at: now })),
      ),
    )

  // Reminders: replace the set for this user.
  check(await sb.from('reminders').delete().eq('user_id', userId))
  if (s.settings.remindersEnabled) {
    const rows = s.settings.reminders.map((r) => ({
      user_id: userId,
      local_id: r.id,
      time_local: r.time,
      days: r.days,
      enabled: r.enabled,
      timezone: tz(),
      channel: platform.id === 'telegram' ? 'telegram' : 'push',
    }))
    if (rows.length) check(await sb.from('reminders').insert(rows))
  }

  // Push subscription for this device.
  if (s.settings.pushEnabled) {
    const sub = await platform.notifications.current()
    if (sub?.endpoint && sub.keys)
      check(
        await sb
          .from('push_subscriptions')
          .upsert({ user_id: userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_agent: navigator.userAgent }, { onConflict: 'endpoint' }),
      )
  }

  // Mark what we pushed.
  const pushed = new Set([...sessions, ...baselines, ...symptoms].map((x) => x.id))
  store.set(
    (st) => ({
      ...st,
      sessions: st.sessions.map((x) => (pushed.has(x.id) ? { ...x, syncedAt: now } : x)),
      baselines: st.baselines.map((x) => (pushed.has(x.id) ? { ...x, syncedAt: now } : x)),
      symptoms: st.symptoms.map((x) => (pushed.has(x.id) ? { ...x, syncedAt: now } : x)),
    }),
    { dirty: false },
  )
}

type Row = Record<string, unknown>

async function pull(userId: string) {
  const sb = supabase!
  const [profile, programState, sessions, baselines, symptoms, achievements, programs] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
    sb.from('user_program_state').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('sessions').select('*, session_sets(*)').eq('user_id', userId),
    sb.from('baseline_tests').select('*').eq('user_id', userId),
    sb.from('symptom_logs').select('*').eq('user_id', userId),
    sb.from('achievements').select('*').eq('user_id', userId),
    sb.from('programs').select('*').eq('owner_id', userId),
  ])
  const now = new Date().toISOString()

  store.set(
    (s) => {
      let next: AppState = { ...s }
      const p = check<Row | null>(profile)
      if (p && (!s.settingsUpdatedAt || String(p.updated_at) > s.settingsUpdatedAt)) {
        next.settings = { ...s.settings, ...(p.settings as object) }
        next.settingsUpdatedAt = String(p.updated_at)
      }
      if (p?.onboarded) next.onboarded = true
      if (p?.rhythm_best) next.rhythmBest = Math.max(s.rhythmBest, Number(p.rhythm_best))

      const ps = check<Row | null>(programState)
      const localStamp = s.program.lastChange?.at ?? s.program.startedAt
      if (ps && String(ps.updated_at) > localStamp) {
        next.program = {
          programId: String(ps.program_id),
          level: Number(ps.level),
          goodStreak: Number(ps.good_streak),
          startedAt: String(ps.started_at),
          lastProgressionAt: (ps.last_progression_at as string) ?? undefined,
          lastChange: (ps.last_change as AppState['program']['lastChange']) ?? undefined,
          discomfortAt: (ps.discomfort_at as string[]) ?? [],
        }
      }

      next.sessions = mergeById(s.sessions, check<Row[]>(sessions).map(sessionFromRow), now)
      next.baselines = mergeById(
        s.baselines,
        check<Row[]>(baselines).map(
          (r): BaselineTest => ({
            id: String(r.id),
            takenAt: String(r.taken_at),
            longestHoldSeconds: Number(r.longest_hold_s),
            flicksIn10s: Number(r.flicks_10s),
            updatedAt: String(r.updated_at),
          }),
        ),
        now,
      )
      next.symptoms = mergeById(
        s.symptoms,
        check<Row[]>(symptoms).map(
          (r): SymptomLog => ({
            id: String(r.id),
            date: String(r.date),
            leaks: Number(r.leaks),
            urgency: Number(r.urgency),
            confidence: Number(r.confidence),
            custom: r.custom == null ? undefined : Number(r.custom),
            note: (r.note as string) ?? undefined,
            updatedAt: String(r.updated_at),
          }),
        ),
        now,
      ).sort((a, b) => a.date.localeCompare(b.date))
      next.achievements = { ...Object.fromEntries(check<Row[]>(achievements).map((r) => [String(r.achievement_id), String(r.earned_at)])), ...s.achievements }
      const remotePrograms = check<Row[]>(programs).map((r) => r.definition as ProgramDef)
      next.customPrograms = [...s.customPrograms, ...remotePrograms.filter((rp) => !s.customPrograms.some((lp) => lp.id === rp.id))]
      return next
    },
    { dirty: false },
  )
}

function mergeById<T extends { id: string; updatedAt: string; syncedAt?: string }>(local: T[], remote: T[], now: string): T[] {
  const map = new Map(local.map((x) => [x.id, x]))
  for (const r of remote) {
    const l = map.get(r.id)
    if (!l || r.updatedAt > l.updatedAt) map.set(r.id, { ...r, syncedAt: now })
  }
  return [...map.values()]
}

function sessionRow(x: SessionLog, userId: string) {
  return {
    id: x.id,
    user_id: userId,
    kind: x.kind ?? 'workout',
    program_id: x.programId,
    program_name: x.programName,
    level: x.level,
    deload: x.deload,
    completed: x.completed,
    rating: x.rating ?? null,
    discomfort: x.discomfort,
    notes: x.notes ?? null,
    started_at: x.startedAt,
    ended_at: x.endedAt,
    duration_s: x.durationSeconds,
    tension_s: x.tensionSeconds,
    longest_hold_s: x.longestHoldSeconds,
    flicks: x.flicks,
    contractions: x.contractions,
    score: x.score ?? null,
    updated_at: x.updatedAt,
  }
}

function setRow(st: SetLog, sessionId: string, userId: string) {
  return {
    session_id: sessionId,
    user_id: userId,
    block_index: st.blockIndex,
    exercise_id: st.exerciseId,
    set_index: st.setIndex,
    target_reps: st.targetReps,
    completed_reps: st.completedReps,
    target_hold_s: st.targetHoldSeconds,
    tension_s: st.tensionSeconds,
  }
}

function sessionFromRow(r: Row): SessionLog {
  const sets = ((r.session_sets as Row[]) ?? [])
    .map(
      (x): SetLog => ({
        blockIndex: Number(x.block_index),
        exerciseId: x.exercise_id as SetLog['exerciseId'],
        setIndex: Number(x.set_index),
        targetReps: Number(x.target_reps),
        completedReps: Number(x.completed_reps),
        targetHoldSeconds: Number(x.target_hold_s),
        tensionSeconds: Number(x.tension_s),
      }),
    )
    .sort((a, b) => a.blockIndex - b.blockIndex || a.setIndex - b.setIndex)
  return {
    id: String(r.id),
    kind: (r.kind as SessionLog['kind']) ?? 'workout',
    programId: String(r.program_id),
    programName: String(r.program_name),
    level: Number(r.level),
    deload: Boolean(r.deload),
    completed: Boolean(r.completed),
    rating: (r.rating as Rating) ?? undefined,
    discomfort: Boolean(r.discomfort),
    notes: (r.notes as string) ?? undefined,
    startedAt: String(r.started_at),
    endedAt: String(r.ended_at),
    durationSeconds: Number(r.duration_s),
    tensionSeconds: Number(r.tension_s),
    longestHoldSeconds: Number(r.longest_hold_s),
    flicks: Number(r.flicks),
    contractions: Number(r.contractions),
    score: r.score == null ? undefined : Number(r.score),
    sets,
    updatedAt: String(r.updated_at),
  }
}

/** Wire up automatic syncing: on sign-in, when back online, and shortly after local changes. */
export function startAutoSync() {
  if (!supabase) return () => {}
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastDirty = store.get().dirtyAt
  const unsubAuth = platform.auth.onChange((u) => u && void syncNow())
  const unsubStore = store.subscribe(() => {
    const d = store.get().dirtyAt
    if (d === lastDirty) return
    lastDirty = d
    clearTimeout(timer)
    timer = setTimeout(() => void syncNow(), 2500)
  })
  const online = () => void syncNow()
  const offline = () => setStatus('offline')
  window.addEventListener('online', online)
  window.addEventListener('offline', offline)
  void syncNow()
  return () => {
    unsubAuth()
    unsubStore()
    clearTimeout(timer)
    window.removeEventListener('online', online)
    window.removeEventListener('offline', offline)
  }
}

/** Sign out and clear this device's copy of the account's data. */
export async function signOutAndClear() {
  await platform.auth.signOut()
  await store.reset()
}
