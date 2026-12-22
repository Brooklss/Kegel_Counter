import type { BaselineTest, SessionLog } from './types'
import { RANKS, xpForLevel, xpLedger } from './game'
import { computeStreak, startOfWeek, totalsByDay, addDays, dayKey, workouts } from './stats'

export interface AchievementContext {
  sessions: SessionLog[]
  baselines: BaselineTest[]
  rhythmBest: number
  xp?: number
  today?: Date
}

export interface AchievementDef {
  id: string
  title: string
  description: string
  /** Abstract glyph key for the badge artwork. */
  glyph: 'dot' | 'ring' | 'rings' | 'wave' | 'peak' | 'moon' | 'spark'
  earned(ctx: AchievementContext): boolean
}

const tensionMinutes = (s: SessionLog[]) => workouts(s).reduce((a, x) => a + x.tensionSeconds, 0) / 60
const totalXp = (c: AchievementContext) => c.xp ?? xpLedger(c.sessions, 2, c.today).total

const XP_MILESTONE_GLYPHS: Record<number, AchievementDef['glyph']> = {
  5: 'spark',
  8: 'ring',
  12: 'wave',
  15: 'peak',
  17: 'rings',
  24: 'rings',
  33: 'peak',
}

const XP_MILESTONES: AchievementDef[] = RANKS.filter((r) => r.from >= 5).map((r) => {
  const threshold = xpForLevel(r.from)
  return {
    id: `xp-${threshold}`,
    title: `${r.title} · ${threshold.toLocaleString('en-US')} XP`,
    description: `${r.avgTimeline} — ${r.meaning}`,
    glyph: XP_MILESTONE_GLYPHS[r.from] ?? 'peak',
    earned: (c) => totalXp(c) >= threshold,
  }
})

function hadFullWeek(sessions: SessionLog[]): boolean {
  const days = totalsByDay(sessions)
  const weeks = new Set([...days.keys()].map((k) => dayKey(startOfWeek(new Date(k + 'T12:00:00')))))
  for (const w of weeks) {
    const start = new Date(w + 'T12:00:00')
    if (Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i))).every((k) => days.has(k))) return true
  }
  return false
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-session', title: 'First breath', description: 'Complete your first session.', glyph: 'dot', earned: (c) => workouts(c.sessions).length >= 1 },
  { id: 'streak-3', title: 'Three in a row', description: 'Train three days running.', glyph: 'ring', earned: (c) => computeStreak(c.sessions, c.today).best >= 3 },
  { id: 'streak-7', title: 'Seven days', description: 'A full week of daily practice.', glyph: 'rings', earned: (c) => computeStreak(c.sessions, c.today).best >= 7 },
  { id: 'streak-30', title: 'Thirty days', description: 'A month-long streak.', glyph: 'rings', earned: (c) => computeStreak(c.sessions, c.today).best >= 30 },
  { id: 'full-week', title: 'Full week', description: 'Train every day of a calendar week, Monday to Sunday.', glyph: 'ring', earned: (c) => hadFullWeek(c.sessions) },
  { id: 'sessions-10', title: 'Ten sessions', description: 'Ten sessions logged.', glyph: 'dot', earned: (c) => workouts(c.sessions).length >= 10 },
  { id: 'sessions-50', title: 'Fifty sessions', description: 'Fifty sessions logged.', glyph: 'spark', earned: (c) => workouts(c.sessions).length >= 50 },
  { id: 'sessions-100', title: 'Century', description: 'One hundred sessions.', glyph: 'spark', earned: (c) => workouts(c.sessions).length >= 100 },
  { id: 'tension-30', title: 'Half an hour', description: '30 minutes total time under tension.', glyph: 'wave', earned: (c) => tensionMinutes(c.sessions) >= 30 },
  { id: 'tension-300', title: 'Five hours', description: '5 hours total time under tension.', glyph: 'wave', earned: (c) => tensionMinutes(c.sessions) >= 300 },
  { id: 'hold-10', title: 'Ten-second hold', description: 'Complete a 10-second rigidity hold.', glyph: 'peak', earned: (c) => c.sessions.some((s) => s.longestHoldSeconds >= 10) },
  { id: 'baseline', title: 'Baseline set', description: 'Take your first baseline test.', glyph: 'dot', earned: (c) => c.baselines.length >= 1 },
  {
    id: 'stronger',
    title: 'Measurably stronger',
    description: 'Beat your first baseline hold on a re-test.',
    glyph: 'peak',
    earned: (c) => {
      const b = [...c.baselines].sort((x, y) => x.takenAt.localeCompare(y.takenAt))
      return b.length >= 2 && b.slice(1).some((x) => x.longestHoldSeconds > b[0].longestHoldSeconds)
    },
  },
  { id: 'deload', title: 'Smart recovery', description: 'Complete a session in a deload week.', glyph: 'moon', earned: (c) => c.sessions.some((s) => s.deload && s.completed) },
  {
    id: 'let-go',
    title: 'Let it go',
    description: '50 reverse Kegels completed.',
    glyph: 'wave',
    earned: (c) => c.sessions.flatMap((s) => s.sets).filter((x) => x.exerciseId === 'reverse-kegel').reduce((a, x) => a + x.completedReps, 0) >= 50,
  },
  {
    id: 'flicks-500',
    title: 'In control',
    description: '500 control flicks completed.',
    glyph: 'spark',
    earned: (c) => workouts(c.sessions).reduce((a, s) => a + s.flicks, 0) >= 500,
  },
  { id: 'rhythm-90', title: 'In rhythm', description: 'Score 90% or more in rhythm mode.', glyph: 'spark', earned: (c) => c.rhythmBest >= 90 },
  ...XP_MILESTONES,
]

/** Returns ids newly earned compared with `already`. */
export function newlyEarned(ctx: AchievementContext, already: Record<string, string>): string[] {
  return ACHIEVEMENTS.filter((a) => !already[a.id] && a.earned(ctx)).map((a) => a.id)
}
