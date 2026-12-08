import { describe, expect, it } from 'vitest'
import { computeStreak, consistency, dayKey, monthGrid, pearson, symptomInsights, weekPeriod, yearGrid, type WeeklyPoint } from './stats'
import type { SessionLog } from './types'

const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).toISOString()
const session = (iso: string): SessionLog => ({
  id: iso,
  startedAt: iso,
  endedAt: iso,
  programId: 'beginner',
  programName: 'Foundations',
  level: 0,
  deload: false,
  completed: true,
  discomfort: false,
  durationSeconds: 300,
  tensionSeconds: 60,
  longestHoldSeconds: 5,
  flicks: 10,
  contractions: 20,
  sets: [],
  updatedAt: iso,
})

// 2026-03-02 is a Monday.
describe('streaks', () => {
  it('counts consecutive days, and today not yet trained does not break it', () => {
    const s = [1, 2, 3].map((d) => session(at(2026, 3, d + 1)))
    expect(computeStreak(s, new Date(2026, 2, 4, 20)).current).toBe(3)
    expect(computeStreak(s, new Date(2026, 2, 5, 8)).current).toBe(3) // Thu morning, not trained yet
  })

  it('one missed day per week is covered by a freeze', () => {
    // Mon, Tue, (miss Wed), Thu, Fri
    const s = [2, 3, 5, 6].map((d) => session(at(2026, 3, d)))
    const r = computeStreak(s, new Date(2026, 2, 6, 20))
    expect(r.current).toBe(4)
    expect(r.frozen).toEqual(['2026-03-04'])
    expect(r.freezeAvailable).toBe(false)
  })

  it('a second miss in the same week breaks the streak', () => {
    // Mon, (miss Tue), Wed, (miss Thu), Fri
    const s = [2, 4, 6].map((d) => session(at(2026, 3, d)))
    expect(computeStreak(s, new Date(2026, 2, 6, 20)).current).toBe(2)
  })

  it('freezes reset each week', () => {
    // Week 1: miss Wed 4. Week 2: miss Wed 11.
    const days = [2, 3, 5, 6, 7, 8, 9, 10, 12]
    const s = days.map((d) => session(at(2026, 3, d)))
    expect(computeStreak(s, new Date(2026, 2, 12, 20)).current).toBe(days.length)
  })

  it('tracks the best streak', () => {
    const s = [...[2, 3, 4, 5, 6].map((d) => session(at(2026, 3, d))), session(at(2026, 3, 20))]
    const r = computeStreak(s, new Date(2026, 2, 20, 20))
    expect(r.current).toBe(1)
    expect(r.best).toBe(5)
  })
})

describe('periods', () => {
  it('weeks start on Monday', () => {
    expect(dayKey(weekPeriod(new Date(2026, 2, 8)).start)).toBe('2026-03-02')
  })
  it('consistency counts only elapsed days', () => {
    const s = [2, 3].map((d) => session(at(2026, 3, d)))
    const p = weekPeriod(new Date(2026, 2, 3))
    expect(consistency(s, p, new Date(2026, 2, 3, 20))).toBe(1)
    expect(consistency(s, p, new Date(2026, 2, 8, 20))).toBeCloseTo(2 / 7)
  })
  it('month grid pads to full weeks', () => {
    const g = monthGrid(new Date(2026, 2, 1)) // March 2026 starts on Sunday
    expect(g[0].slice(0, 6).every((c) => c === null)).toBe(true)
    expect(g[0][6]).toBe('2026-03-01')
    expect(g.every((r) => r.length === 7)).toBe(true)
  })
  it('year grid has 53 week columns with no future days', () => {
    const today = new Date(2026, 2, 4)
    const g = yearGrid(today)
    expect(g).toHaveLength(53)
    expect(g[52].filter(Boolean).at(-1)).toBe('2026-03-04')
  })
})

describe('correlation', () => {
  it('computes Pearson r', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1)
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1)
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull()
  })
  it('finds a helpful relationship between volume and leaks', () => {
    const pts: WeeklyPoint[] = [5, 10, 15, 20, 25].map((t, i) => ({
      week: `w${i}`,
      tensionMinutes: t,
      sessions: 5,
      leaks: 8 - i * 1.5,
      urgency: null,
      confidence: null,
      custom: null,
    }))
    const ins = symptomInsights(pts)
    expect(ins.some((i) => i.title.includes('fewer leaks'))).toBe(true)
    expect(ins.some((i) => i.title === 'Leaks trending down')).toBe(true)
  })
})
