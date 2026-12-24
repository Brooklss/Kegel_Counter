import { dayKey } from './stats'

// Guided Start-Stop stamina practice and warm-up aid. Pure data & logic,
// local-first & syncable. No erotic text here: it can trigger a relapse.

export type ResponseLevel = 'soft' | 'partial' | 'firm'
export type PaceQuality = 'light' | 'medium' | 'rushed'

export interface PracticeSession {
  id: string
  at: string
  /** Seconds actively practicing (excluding pause cooldowns). */
  activeSeconds: number
  /** Total session duration including warm-up and pause resets. */
  totalSeconds: number
  /** Number of 7/10 pauses (plateaus) completed. */
  plateaus: number
  response: ResponseLevel
  pace: PaceQuality
  /** Practiced without visual porn or porn memories. */
  pornFree: boolean
  note?: string
  updatedAt: string
}

export interface PracticeState {
  warmupSeconds: number
  pauseSeconds: number
  sessions: PracticeSession[]
  deletedSessionIds: string[]
}

export function defaultPractice(): PracticeState {
  return {
    warmupSeconds: 60,
    pauseSeconds: 35,
    sessions: [],
    deletedSessionIds: [],
  }
}

/**
 * Practice data from storage, a backup or the cloud, keeping only the fields we still use.
 * This is what deletes stories saved in the removed reading library.
 */
export function cleanPractice(raw: Partial<PracticeState> | undefined | null): PracticeState {
  const d = defaultPractice()
  return {
    warmupSeconds: raw?.warmupSeconds ?? d.warmupSeconds,
    pauseSeconds: raw?.pauseSeconds ?? d.pauseSeconds,
    sessions: raw?.sessions ?? [],
    deletedSessionIds: raw?.deletedSessionIds ?? [],
  }
}

/** True if saved practice data still holds anything from the removed reading library. */
export const hasOldStories = (raw: unknown): boolean =>
  !!raw && typeof raw === 'object' && ('stories' in raw || 'deletedStoryIds' in raw)

// ── Arousal scale & getting-started help ───────────────────────────────────

export interface ArousalZone {
  range: string
  name: string
  hint: string
}

export const AROUSAL_ZONES: ArousalZone[] = [
  {
    range: '1–3',
    name: 'Warm-up',
    hint: 'Calm, slow touch and warmth. No pressure to get fully hard right away—blood flow follows relaxation.',
  },
  {
    range: '4–6',
    name: 'Steady zone',
    hint: 'Comfortable, present sensation. Breathe into your belly, keep glutes soft, and use a light grip.',
  },
  {
    range: '7',
    name: 'Checkpoint — Pause here',
    hint: 'Notice the earliest buildup before the reflex kicks in. Tap Pause, take hands off, and drop your pelvic floor.',
  },
  {
    range: '8–10',
    name: 'Point of no return',
    hint: 'Too close to stop easily. Next time, pause slightly earlier at 6 or 7 so you stay in control.',
  },
]

export interface SlowStartTip {
  title: string
  body: string
}

export const SLOW_START_TIPS: SlowStartTip[] = [
  {
    title: 'You do not need a full erection to start',
    body: 'Blood flow follows calm parasympathetic nerves—not force. Starting gently at soft or half-firm builds healthy nerve pathways without rushing.',
  },
  {
    title: 'Flatline after quitting porn is normal',
    body: 'In weeks 2–6 without porn, brain receptors are resetting and desire can feel quiet. Do not panic-test yourself with porn; keep things warm, slow, or switch to a 3-minute pelvic release.',
  },
  {
    title: 'Stop checking "is it working yet?"',
    body: 'Watching yourself triggers adrenaline, which literally tightens blood vessels. Put attention on warmth and slow breathing instead of judging firmness.',
  },
  {
    title: 'Use warmth, lubrication & a light touch',
    body: 'A dry, tight "death grip" desensitizes nerves. Warm hands, water-based lube or lotion, and slow feather-light motion help wake up natural sensitivity.',
  },
]

// ── Stats & XP ─────────────────────────────────────────────────────────────

export interface PracticeStats {
  count: number
  avgActiveSeconds: number
  bestActiveSeconds: number
  avgPlateaus: number
  firmRate: number | null
  lightPaceRate: number | null
}

export function practiceStats(sessions: PracticeSession[], now: Date = new Date(), windowDays = 30): PracticeStats {
  const cutoff = new Date(now.getTime() - windowDays * 86_400_000).toISOString()
  const list = sessions.filter((s) => s.at >= cutoff)
  if (list.length === 0) {
    return { count: 0, avgActiveSeconds: 0, bestActiveSeconds: 0, avgPlateaus: 0, firmRate: null, lightPaceRate: null }
  }
  const avgActiveSeconds = Math.round(list.reduce((a, s) => a + s.activeSeconds, 0) / list.length)
  const bestActiveSeconds = list.reduce((m, s) => Math.max(m, s.activeSeconds), 0)
  const avgPlateaus = Math.round((list.reduce((a, s) => a + s.plateaus, 0) / list.length) * 10) / 10
  const firmRate = list.filter((s) => s.response === 'firm').length / list.length
  const lightPaceRate = list.filter((s) => s.pace === 'light').length / list.length
  return { count: list.length, avgActiveSeconds, bestActiveSeconds, avgPlateaus, firmRate, lightPaceRate }
}

/** Up to 1 mindful porn-free control practice per day earns 20 XP toward the shared Floor rank. */
export function practiceXp(p: PracticeState): number {
  const days = new Set<string>()
  for (const s of p.sessions) {
    if (s.pornFree && s.activeSeconds >= 120) days.add(dayKey(s.at))
  }
  return days.size * 20
}

// ── Sync merge ─────────────────────────────────────────────────────────────

const TOMBSTONE_CAP = 300

function mergeList<T extends { id: string; updatedAt: string }>(
  local: T[],
  remote: T[],
  deletedIds: Set<string>,
  sortKey: (x: T) => string,
): T[] {
  const map = new Map<string, T>()
  for (const item of [...local, ...remote]) {
    if (deletedIds.has(item.id)) continue
    const have = map.get(item.id)
    if (!have || item.updatedAt > have.updatedAt) map.set(item.id, item)
  }
  return [...map.values()].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
}

export function mergePractice(local: PracticeState, remote: Partial<PracticeState> | undefined | null): PracticeState {
  if (!remote || typeof remote !== 'object') return local
  const delSessions = new Set([...local.deletedSessionIds, ...(remote.deletedSessionIds ?? [])])
  return {
    warmupSeconds: remote.warmupSeconds ?? local.warmupSeconds,
    pauseSeconds: remote.pauseSeconds ?? local.pauseSeconds,
    sessions: mergeList(local.sessions, remote.sessions ?? [], delSessions, (x) => x.at),
    deletedSessionIds: [...delSessions].slice(-TOMBSTONE_CAP),
  }
}
