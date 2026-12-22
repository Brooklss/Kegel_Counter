import { useSyncExternalStore } from 'react'
import type { BaselineTest, ProgramDef, Rating, SessionLog, SetLog } from '@/domain/types'
import { mergePractice, type PracticeState } from '@/domain/practice'
import { mergeRecovery, type RecoveryState } from '@/domain/recovery'
import { platform } from '@/platform'
import { checkAchievements } from './actions'
import { defaultState, store, type AppState } from './store'
import { supabase } from './supabase'

// Local-first sync. Every write lands in IndexedDB first (so workouts work
// offline, and the unsynced rows ARE the offline queue: each row carries
// `syncedAt`). When the user is signed in, a sync first pulls the account's
// rows (last write wins per row), then pushes whatever is newer locally.
//
// Pulling first matters: on a new device the local state is a blank guest, and
// pushing it first would overwrite a returning user's profile and level.
//
// First sign-in on a device with guest data = merge: guest workouts are kept and
// uploaded into the account; the account's profile and program win unless the
// guest has trained more recently.
//
// Triggers: sign-in, coming back online, the app becoming visible again, a few
// seconds after any local change, every few minutes while open, and retries
// with backoff after a failure.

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
let failures = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined

/** Retry after a failed sync: 15 s, 30 s, 1 min … up to 5 min. Coming online retries immediately. */
function scheduleRetry() {
  clearTimeout(retryTimer)
  const delay = Math.min(5 * 60_000, 15_000 * 2 ** Math.max(0, failures - 1))
  retryTimer = setTimeout(() => void syncNow(), delay)
}

/** Local changes not yet in the cloud: unsynced workouts and baseline tests, plus settings/progress edits. */
export function pendingChanges(s: AppState = store.get()): { workouts: number; other: boolean } {
  const workouts = s.sessions.filter(needsPush).length + s.baselines.filter(needsPush).length + (s.deletedSessionIds?.length ?? 0)
  const other = (!!s.dirtyAt && (!s.lastSyncAt || s.dirtyAt > s.lastSyncAt)) || (s.deletedProgramIds?.length ?? 0) > 0
  return { workouts, other }
}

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
    // Local data belongs to a different account: start clean for this one (keep device settings).
    if (store.get().userId && store.get().userId !== user.id) {
      const fresh = defaultState()
      store.set((s) => ({ ...fresh, settings: s.settings, account: s.account }), { dirty: false })
    }
    const firstLink = store.get().userId !== user.id
    await pull(user.id, firstLink)
    await push(user.id)
    store.set((s) => ({ ...s, userId: user.id, lastSyncAt: new Date().toISOString() }), { dirty: false })
    failures = 0
    setStatus('idle')
  } catch (e) {
    console.warn('Sync failed', e)
    failures++
    setStatus(navigator.onLine ? 'error' : 'offline', e instanceof Error ? e.message : String(e))
    scheduleRetry()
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
      // The quit tracker and start-stop practice ride along in the profile's settings JSON (merged by entry, see pull()).
      settings: { ...s.settings, recovery: s.recovery, practice: s.practice },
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

  const deletedSessions = s.deletedSessionIds ?? []
  if (deletedSessions.length) check(await sb.from('sessions').delete().eq('user_id', userId).in('id', deletedSessions))

  const deletedPrograms = s.deletedProgramIds ?? []
  if (deletedPrograms.length) check(await sb.from('programs').delete().eq('owner_id', userId).in('id', deletedPrograms))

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

  const ach = Object.entries(s.achievements)
  if (ach.length) check(await sb.from('achievements').upsert(ach.map(([id, at]) => ({ user_id: userId, achievement_id: id, earned_at: at }))))

  if (s.customPrograms.length)
    check(
      await sb.from('programs').upsert(
        s.customPrograms.map((p) => ({
          id: p.id,
          owner_id: userId,
          name: p.name,
          tagline: p.tagline,
          description: p.description,
          definition: p,
          is_builtin: false,
          updated_at: p.updatedAt ?? now,
        })),
      ),
    )

  // Reminders: upsert active rows (preserving server `last_sent_at`) and delete only removed ones.
  if (!s.settings.remindersEnabled) {
    check(await sb.from('reminders').delete().eq('user_id', userId))
  } else {
    const keepIds = s.settings.reminders.map((r) => r.id)
    const existing = check<Array<{ local_id: string }>>(await sb.from('reminders').select('local_id').eq('user_id', userId))
    const staleIds = (existing ?? []).map((r) => r.local_id).filter((id) => !keepIds.includes(id))
    if (staleIds.length) check(await sb.from('reminders').delete().eq('user_id', userId).in('local_id', staleIds))

    const rows = s.settings.reminders.map((r) => ({
      user_id: userId,
      local_id: r.id,
      time_local: r.time,
      days: r.days,
      enabled: r.enabled,
      timezone: tz(),
      channel: platform.id === 'telegram' ? 'telegram' : 'push',
    }))
    if (rows.length) check(await sb.from('reminders').upsert(rows, { onConflict: 'user_id,local_id' }))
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

  // Mark what we pushed and clear tombstones that were just deleted remotely.
  const pushed = new Set([...sessions, ...baselines].map((x) => x.id))
  const deletedSessionSet = new Set(deletedSessions)
  const deletedProgramSet = new Set(deletedPrograms)
  store.set(
    (st) => ({
      ...st,
      deletedSessionIds: (st.deletedSessionIds ?? []).filter((id) => !deletedSessionSet.has(id)),
      deletedProgramIds: (st.deletedProgramIds ?? []).filter((id) => !deletedProgramSet.has(id)),
      sessions: st.sessions.map((x) => (pushed.has(x.id) ? { ...x, syncedAt: now } : x)),
      baselines: st.baselines.map((x) => (pushed.has(x.id) ? { ...x, syncedAt: now } : x)),
    }),
    { dirty: false },
  )
}

type Row = Record<string, unknown>

async function pull(userId: string, firstLink: boolean) {
  const sb = supabase!
  const [profile, programState, sessions, baselines, achievements, programs] = await Promise.all([
    sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
    sb.from('user_program_state').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('sessions').select('*, session_sets(*)').eq('user_id', userId),
    sb.from('baseline_tests').select('*').eq('user_id', userId),
    sb.from('achievements').select('*').eq('user_id', userId),
    sb.from('programs').select('*').eq('owner_id', userId),
  ])
  const now = new Date().toISOString()

  store.set(
    (s) => {
      let next: AppState = { ...s }
      const p = check<Row | null>(profile)
      // An account that has never saved settings has an empty settings object: don't let it override this device's.
      const { recovery: remoteRecovery, practice: remotePractice, ...remoteSettings } = (p?.settings ?? {}) as Record<string, unknown> & {
        recovery?: Partial<RecoveryState>
        practice?: Partial<PracticeState>
      }
      const hasRemoteSettings = Object.keys(remoteSettings).length > 0
      if (p && hasRemoteSettings && (!s.settingsUpdatedAt || String(p.updated_at) > s.settingsUpdatedAt)) {
        next.settings = { ...s.settings, ...remoteSettings }
        next.settingsUpdatedAt = String(p.updated_at)
      }
      next.recovery = mergeRecovery(s.recovery, remoteRecovery)
      next.practice = mergePractice(s.practice, remotePractice)
      if (p?.onboarded) next.onboarded = true
      if (p?.rhythm_best) next.rhythmBest = Math.max(s.rhythmBest, Number(p.rhythm_best))

      const ps = check<Row | null>(programState)
      const localStamp = s.program.lastChange?.at ?? s.program.startedAt
      // On the first sync for this account, a device that hasn't trained yet always takes the account's program
      // (a fresh guest's startedAt is "now", which would otherwise look newer than the real progress).
      const localUntrained = !s.program.lastChange && !s.sessions.some((x) => x.kind !== 'rhythm')
      if (ps && (String(ps.updated_at) > localStamp || (firstLink && localUntrained))) {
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

      const deletedSessions = new Set(s.deletedSessionIds ?? [])
      const remoteSessions = check<Row[]>(sessions).map(sessionFromRow).filter((r) => !deletedSessions.has(r.id))
      next.sessions = mergeById(s.sessions, remoteSessions, now)
      // A returning user with training history never sees first-time onboarding again.
      if (next.sessions.some((x) => x.kind !== 'rhythm')) next.onboarded = true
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
      next.achievements = { ...Object.fromEntries(check<Row[]>(achievements).map((r) => [String(r.achievement_id), String(r.earned_at)])), ...s.achievements }
      const deletedPrograms = new Set(s.deletedProgramIds ?? [])
      const remotePrograms = check<Row[]>(programs)
        .filter((r) => !deletedPrograms.has(String(r.id)))
        .map((r) => ({ ...(r.definition as ProgramDef), updatedAt: String(r.updated_at) }))
      const progMap = new Map(s.customPrograms.map((p) => [p.id, p]))
      for (const rp of remotePrograms) {
        const lp = progMap.get(rp.id)
        if (!lp || (rp.updatedAt ?? '') > (lp.updatedAt ?? '')) progMap.set(rp.id, rp)
      }
      next.customPrograms = [...progMap.values()]
      return next
    },
    { dirty: false },
  )
  checkAchievements()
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

const PERIODIC_MS = 5 * 60_000
const VISIBLE_MIN_GAP_MS = 30_000

/** Wire up automatic syncing (see the triggers at the top of this file). */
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
  const online = () => {
    failures = 0
    void syncNow()
  }
  const offline = () => setStatus('offline')
  const visible = () => {
    if (document.visibilityState !== 'visible') return
    const last = store.get().lastSyncAt
    const { workouts, other } = pendingChanges()
    if (workouts || other || !last || Date.now() - new Date(last).getTime() > VISIBLE_MIN_GAP_MS) void syncNow()
  }
  const periodic = setInterval(() => document.visibilityState === 'visible' && void syncNow(), PERIODIC_MS)
  window.addEventListener('online', online)
  window.addEventListener('offline', offline)
  document.addEventListener('visibilitychange', visible)
  if (!navigator.onLine) setStatus('offline')
  void syncNow()
  return () => {
    unsubAuth()
    unsubStore()
    clearTimeout(timer)
    clearTimeout(retryTimer)
    clearInterval(periodic)
    window.removeEventListener('online', online)
    window.removeEventListener('offline', offline)
    document.removeEventListener('visibilitychange', visible)
  }
}

/** Sign out and clear this device's copy of the account's data. */
export async function signOutAndClear() {
  await platform.auth.signOut()
  await store.reset()
}
