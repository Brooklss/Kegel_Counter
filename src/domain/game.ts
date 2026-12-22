import { TRAINING } from '@/config/training'
import { addDays, computeStreak, dayKey, parseDay, repShare, startOfDay, startOfWeek, workouts } from './stats'
import type { SessionLog } from './types'

// Game layer: XP, ranks, streak tiers and weekly quests.
// Everything is derived from the session log, so it syncs for free and
// can never drift from what was actually trained.
// Sessions past the daily goal earn less, and nothing beyond 4 a day,
// so the game never rewards overtraining.

export interface XpItem {
  label: string
  xp: number
}
export interface SessionXp {
  total: number
  items: XpItem[]
}

export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365]

export interface RankStage {
  from: number
  title: string
  discreetTitle: string
  /** Average timeline for a consistent user (~5–6 days/week on Floor protocols). */
  avgTimeline: string
  /** What reaching this XP stage signifies on average for male sexual health. */
  meaning: string
  discreetMeaning: string
}

// Calibrated against peer-reviewed male pelvic-floor (PFMT) & exercise-physiology
// timelines (Dorey et al., Pastore et al., skeletal neural-vs-hypertrophy curves)
// using the app's average earning rate (~1,200–1,600 XP/week at 5–6 days/week).
export const RANKS: readonly RankStage[] = [
  {
    from: 1,
    title: 'Pelvic Awareness',
    discreetTitle: 'Getting Started',
    avgTimeline: 'Day 1',
    meaning: 'Baseline stage: locating the muscles at the base without clenching glutes, thighs, or abs, and relaxing fully after each squeeze.',
    discreetMeaning: 'Baseline stage: learning clean muscle isolation and full relaxation after each repetition.',
  },
  {
    from: 3,
    title: 'Mind-Muscle Link',
    discreetTitle: 'Early Focus',
    avgTimeline: '~Days 2–4 avg',
    meaning: 'Motor mapping begins: the nervous system learns clean squeeze-and-release timing before physical performance shifts appear.',
    discreetMeaning: 'Motor mapping begins: building clean contraction-and-release timing before strength shifts appear.',
  },
  {
    from: 5,
    title: 'Neural Drive',
    discreetTitle: 'Neural Sync',
    avgTimeline: '~Weeks 1–2 avg',
    meaning: 'Neural adaptation phase (~90% of early strength): faster motor-unit firing and cleaner isolation; noticeable sexual changes usually have not started yet.',
    discreetMeaning: 'Neural adaptation phase: early gains come from faster nervous-system recruitment and steady form.',
  },
  {
    from: 8,
    title: 'Baseline Tone',
    discreetTitle: 'Steady Tone',
    avgTimeline: '~Weeks 2–4 avg',
    meaning: 'Early neuromuscular tone: coordinated squeeze and reverse-Kegel release automate, often bringing cleaner urinary cutoff and less post-void dribble.',
    discreetMeaning: 'Early neuromuscular tone: movement patterns automate and basic muscle coordination steadies.',
  },
  {
    from: 12,
    title: 'Early Control',
    discreetTitle: 'Early Control',
    avgTimeline: '~Weeks 4–6 avg',
    meaning: 'Early functional shift: most consistent men start noticing the pre-ejaculatory buildup (~6–7/10) earlier, slight ejaculatory delay, and steadier blood trapping.',
    discreetMeaning: 'Early functional shift: reflexes feel steadier and foundational endurance begins to show.',
  },
  {
    from: 15,
    title: 'Firm Rigidity',
    discreetTitle: 'Core Strength',
    avgTimeline: '~Weeks 8–10 avg',
    meaning: 'Structural muscle growth joins neural drive: stronger bulbocavernosus and ischiocavernosus compression supports firmer erection quality and longer holds.',
    discreetMeaning: 'Structural adaptation joins neural drive: deeper endurance and sustained hold capacity build.',
  },
  {
    from: 17,
    title: 'Lasting Stamina',
    discreetTitle: 'Peak Conditioning',
    avgTimeline: '~Week 12 avg (3 mo)',
    meaning: '12-week clinical benchmark: trials at this volume show significant average gains in erection firmness (IIEF) and ejaculatory control (IELT).',
    discreetMeaning: '12-week training benchmark: structured daily volume reaches full conditioning for strength and endurance.',
  },
  {
    from: 24,
    title: 'Full Function',
    discreetTitle: 'Consolidated Form',
    avgTimeline: '~Week 24 avg (6 mo)',
    meaning: '6-month maturation benchmark: long-term studies show structural pelvic adaptations stabilize into durable erectile rigidity and reliable control.',
    discreetMeaning: '6-month maturation benchmark: physical adaptations consolidate into reliable long-term baseline capacity.',
  },
  {
    from: 33,
    title: 'Pelvic Mastery',
    discreetTitle: 'Long-Term Mastery',
    avgTimeline: '~9–12+ mo avg',
    meaning: 'Long-term maintenance stage: preserves veno-occlusive rigidity, ejaculatory latency, and pelvic relaxation while preventing detraining.',
    discreetMeaning: 'Long-term maintenance stage: sustains deep conditioning and prevents detraining over time.',
  },
]

/** Total XP needed to reach `level` (level 1 = 0 XP). */
export const xpForLevel = (level: number) => 60 * (level - 1) * level

export interface RankInfo {
  level: number
  title: string
  avgTimeline: string
  meaning: string
  xp: number
  /** XP earned inside the current level, and the size of the level. */
  into: number
  span: number
  progress: number
  nextTitle: string | null
  nextTitleAt: number | null
  nextAvgTimeline: string | null
  nextMeaning: string | null
}

export function rankFor(xp: number, discreet = false): RankInfo {
  const safeXp = Math.max(0, xp)
  let level = 1
  while (xpForLevel(level + 1) <= safeXp) level++
  const current = [...RANKS].reverse().find((r) => level >= r.from)!
  const next = RANKS.find((r) => r.from > level)
  const span = xpForLevel(level + 1) - xpForLevel(level)
  const into = safeXp - xpForLevel(level)
  return {
    level,
    title: discreet ? current.discreetTitle : current.title,
    avgTimeline: current.avgTimeline,
    meaning: discreet ? current.discreetMeaning : current.meaning,
    xp: safeXp,
    into,
    span,
    progress: into / span,
    nextTitle: next ? (discreet ? next.discreetTitle : next.title) : null,
    nextTitleAt: next?.from ?? null,
    nextAvgTimeline: next?.avgTimeline ?? null,
    nextMeaning: next ? (discreet ? next.discreetMeaning : next.meaning) : null,
  }
}

export type FlameTier = 'out' | 'spark' | 'flame' | 'blaze' | 'inferno' | 'legend'

export function flameTier(streak: number): FlameTier {
  if (streak <= 0) return 'out'
  if (streak < 3) return 'spark'
  if (streak < 7) return 'flame'
  if (streak < 14) return 'blaze'
  if (streak < 30) return 'inferno'
  return 'legend'
}

export const FLAME_LABEL: Record<FlameTier, string> = {
  out: 'No streak',
  spark: 'Spark',
  flame: 'On fire',
  blaze: 'Blazing',
  inferno: 'Inferno',
  legend: 'Legendary',
}

export function nextMilestone(streak: number): { target: number; prev: number } {
  const target = STREAK_MILESTONES.find((m) => m > streak) ?? Math.ceil((streak + 1) / 100) * 100
  const prev = [...STREAK_MILESTONES].reverse().find((m) => m <= streak) ?? 0
  return { target, prev }
}

// ── Weekly quests ──────────────────────────────────────────────────────────

export interface Quest {
  id: string
  title: string
  progress: number
  goal: number
  reward: number
  done: boolean
}

const quality = (s: SessionLog) => Math.min(s.contractions, 50)

export function weeklyQuests(sessions: SessionLog[], weekStart: Date, dailyTarget: number): Quest[] {
  const start = startOfWeek(weekStart)
  const end = addDays(start, 7)
  const inWeek = workouts(sessions).filter((s) => {
    const d = new Date(s.startedAt)
    return d >= start && d < end
  })
  const perDay = new Map<string, number>()
  for (const s of inWeek) perDay.set(dayKey(s.startedAt), (perDay.get(dayKey(s.startedAt)) ?? 0) + 1)
  const days = perDay.size
  const goalDays = [...perDay.values()].filter((n) => n >= dailyTarget).length
  const reps = inWeek.reduce((a, s) => a + quality(s), 0)
  const q = (id: string, title: string, progress: number, goal: number, reward: number): Quest => ({
    id,
    title,
    progress: Math.min(progress, goal),
    goal,
    reward,
    done: progress >= goal,
  })
  return [
    q('days', 'Train on 5 different days', days, 5, 100),
    q('goal', 'Hit your daily goal 3 times', goalDays, 3, 80),
    q('reps', 'Complete 250 quality contractions', reps, 250, 80),
  ]
}

// ── XP ledger ──────────────────────────────────────────────────────────────

export interface Ledger {
  total: number
  bySession: Map<string, SessionXp>
  questXp: number
}

/** Streak length on `day`, counting that day as trained. */
function streakOn(trainedSorted: SessionLog[], day: Date): number {
  const upTo = dayKey(day)
  return computeStreak(
    trainedSorted.filter((s) => dayKey(s.startedAt) <= upTo),
    day,
  ).current
}

export function xpLedger(sessions: SessionLog[], dailyTarget: number, today: Date = new Date()): Ledger {
  const target = Math.max(1, dailyTarget)
  const all = [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const trained = workouts(all)
  const bySession = new Map<string, SessionXp>()
  const countPerDay = new Map<string, number>()
  const streakCache = new Map<string, number>()
  let total = 0

  for (const s of all) {
    const day = dayKey(s.startedAt)
    const items: XpItem[] = []
    if ((s.kind ?? 'workout') === 'rhythm') {
      const xp = Math.min(25, Math.round((s.score ?? 0) / 4))
      if (xp > 0) items.push({ label: 'Rhythm score', xp })
    } else {
      const n = countPerDay.get(day) ?? 0
      countPerDay.set(day, n + 1)
      const factor = repShare(s) < TRAINING.countAtRepShare ? 0 : n < target ? 1 : n < 4 ? 0.5 : 0
      if (factor > 0) {
        items.push({ label: s.completed ? 'Session complete' : 'Partial session', xp: s.completed ? 40 : 15 })
        if (quality(s) > 0) items.push({ label: `${quality(s)} contractions`, xp: quality(s) })
        if (s.completed && (s.rating === 'easy' || s.rating === 'right')) items.push({ label: 'Clean reps', xp: 15 })
        if (factor < 1) {
          for (const it of items) it.xp = Math.round(it.xp * factor)
          items.push({ label: 'Extra session (half XP, rest matters too)', xp: 0 })
        }
      }
      if (n === 0) {
        if (!streakCache.has(day)) streakCache.set(day, streakOn(trained, parseDay(day)))
        const streak = streakCache.get(day)!
        if (streak > 1) items.push({ label: `Day ${streak} streak bonus`, xp: Math.min(streak, 30) * 2 })
        if ((STREAK_MILESTONES as number[]).includes(streak)) items.push({ label: `${streak}-day milestone`, xp: streak >= 30 ? 150 : 50 })
      }
      if (n + 1 === target) items.push({ label: 'Daily goal hit', xp: 30 })
    }
    const sum = items.reduce((a, x) => a + x.xp, 0)
    bySession.set(s.id, { total: sum, items: items.filter((x) => x.xp > 0 || x.label.startsWith('Extra')) })
    total += sum
  }

  // Completed weekly quests, every week since the first session.
  let questXp = 0
  if (trained.length) {
    for (let w = startOfWeek(new Date(trained[0].startedAt)); w <= startOfDay(today); w = addDays(w, 7)) {
      questXp += weeklyQuests(trained, w, target)
        .filter((q) => q.done)
        .reduce((a, q) => a + q.reward, 0)
    }
  }
  return { total: total + questXp, bySession, questXp }
}

// ── Streak status ──────────────────────────────────────────────────────────

export interface StreakStatus {
  current: number
  best: number
  tier: FlameTier
  trainedToday: boolean
  /** Streak alive but today not trained yet. */
  atRisk: boolean
  /** Milliseconds until midnight. */
  msLeft: number
  milestone: { target: number; prev: number }
  freezeAvailable: boolean
}

export function streakStatus(sessions: SessionLog[], now: Date = new Date()): StreakStatus {
  const s = computeStreak(sessions, now)
  const midnight = addDays(startOfDay(now), 1)
  return {
    current: s.current,
    best: s.best,
    tier: flameTier(s.current),
    trainedToday: s.trainedToday,
    atRisk: s.current > 0 && !s.trainedToday,
    msLeft: midnight.getTime() - now.getTime(),
    milestone: nextMilestone(s.current),
    freezeAvailable: s.freezeAvailable,
  }
}

