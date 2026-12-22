import { useEffect, useState } from 'react'
import { defaultRecovery, type CheckInEvent, type IfThenPlan, type RecoveryState, type SlipEvent, type UrgeEvent } from '@/domain/recovery'
import { dayKey } from '@/domain/stats'
import { checkAchievements } from './actions'
import { store, uid, useAppState } from './store'

// Actions for the quit tracker. Every change lands in the local store first;
// sync.ts mirrors it to the account.

const nowIso = () => new Date().toISOString()

export function useRecovery(): RecoveryState {
  return useAppState().recovery
}

function setRecovery(update: (r: RecoveryState) => RecoveryState) {
  store.set((s) => ({ ...s, recovery: update(s.recovery) }))
}

/** Change the plan / profile part (last write wins across devices). */
export function updateRecovery(patch: Partial<Omit<RecoveryState, 'events' | 'deletedIds' | 'profileUpdatedAt'>>) {
  setRecovery((r) => ({ ...r, ...patch, profileUpdatedAt: nowIso() }))
}

export function startRecovery(opts: { goal: RecoveryState['goal']; startedAt: string; reasons: string[]; targetDays: number }) {
  updateRecovery({ ...opts, enabled: true })
}

export function logUrge(e: Omit<UrgeEvent, 'id' | 'kind' | 'updatedAt' | 'at'> & { at?: string }): UrgeEvent {
  const ev: UrgeEvent = { ...e, kind: 'urge', id: uid(), at: e.at ?? nowIso(), updatedAt: nowIso() }
  setRecovery((r) => ({ ...r, events: [...r.events, ev] }))
  checkAchievements()
  return ev
}

export function logSlip(e: Omit<SlipEvent, 'id' | 'kind' | 'updatedAt' | 'at'> & { at?: string }): SlipEvent {
  const ev: SlipEvent = { ...e, kind: 'slip', id: uid(), at: e.at ?? nowIso(), updatedAt: nowIso() }
  setRecovery((r) => ({ ...r, events: [...r.events, ev] }))
  return ev
}

export function saveCheckIn(c: Pick<CheckInEvent, 'mood' | 'urge' | 'pledged'>, day = dayKey(new Date())) {
  setRecovery((r) => {
    const existing = r.events.find((e): e is CheckInEvent => e.kind === 'checkin' && e.day === day)
    const ev: CheckInEvent = { ...c, kind: 'checkin', day, id: existing?.id ?? uid(), at: existing?.at ?? nowIso(), updatedAt: nowIso() }
    return { ...r, events: [...r.events.filter((e) => e.id !== ev.id), ev] }
  })
  checkAchievements()
}

export function updateRecoveryEvent(id: string, patch: Partial<Pick<UrgeEvent | SlipEvent, 'triggers' | 'place' | 'note' | 'intensity'>> & { lesson?: string }) {
  setRecovery((r) => ({
    ...r,
    events: r.events.map((e) => {
      if (e.id !== id || e.kind === 'checkin') return e
      const base = { ...e, ...patch, updatedAt: nowIso() }
      if (e.kind === 'slip' && patch.lesson !== undefined) return { ...base, lesson: patch.lesson }
      return base
    }),
  }))
}

export function deleteRecoveryEvent(id: string) {
  setRecovery((r) => ({ ...r, events: r.events.filter((e) => e.id !== id), deletedIds: [...new Set([...r.deletedIds, id])] }))
}

export function addPlan(p: Omit<IfThenPlan, 'id'>) {
  const r = store.get().recovery
  updateRecovery({ plans: [...r.plans, { ...p, id: uid() }] })
}

export function removePlan(id: string) {
  updateRecovery({ plans: store.get().recovery.plans.filter((p) => p.id !== id) })
}

export function toggleChecklist(id: string) {
  const list = store.get().recovery.checklist
  updateRecovery({ checklist: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] })
}

/** Erase all quit data (everywhere, once synced) and turn the feature off. */
export function eraseRecovery() {
  const now = nowIso()
  store.set((s) => ({ ...s, recoveryLock: undefined, recovery: { ...defaultRecovery(now), profileUpdatedAt: now, erasedAt: now } }))
}

/** Turn the tracker on without the setup steps (someone who went straight to SOS). Clean time starts now. */
export function ensureStarted() {
  if (!store.get().recovery.enabled) updateRecovery({ enabled: true, startedAt: nowIso() })
}

// ── Privacy lock ───────────────────────────────────────────────────────────
// A PIN that hides the section from someone glancing at your phone. It is a
// curtain, not encryption: the data itself is stored like the rest of the app.

async function sha256(text: string): Promise<string> {
  const salted = `floor-quit:${text}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salted))
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Fallback for non-secure HTTP local-network testing where SubtleCrypto is unavailable.
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`
}

let unlocked = false
let hiddenAt = 0
const lockListeners = new Set<() => void>()
const emitLock = () => lockListeners.forEach((l) => l())

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now()
    else if (hiddenAt && Date.now() - hiddenAt > 60_000 && unlocked) {
      unlocked = false
      emitLock()
    }
  })
}

export async function setLockPin(pin: string | null) {
  const hash = pin ? await sha256(pin) : undefined
  store.set((s) => ({ ...s, recoveryLock: hash }), { dirty: false })
  unlocked = true
  emitLock()
}

export async function tryUnlock(pin: string): Promise<boolean> {
  const ok = (await sha256(pin)) === store.get().recoveryLock
  if (ok) {
    unlocked = true
    emitLock()
  }
  return ok
}

export function lockNow() {
  unlocked = false
  emitLock()
}

/** True when the quit section should show its lock screen. */
export function useLocked(): boolean {
  const { recoveryLock } = useAppState()
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    lockListeners.add(l)
    return () => {
      lockListeners.delete(l)
    }
  }, [])
  return !!recoveryLock && !unlocked
}
