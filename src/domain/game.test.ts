import { describe, expect, it } from 'vitest'
import { flameTier, nextMilestone, rankFor, streakStatus, weeklyQuests, xpForLevel, xpLedger } from './game'
import { repShare } from './stats'
import type { SessionLog } from './types'

let n = 0
const s = (iso: string, extra: Partial<SessionLog> = {}): SessionLog => ({
  id: `s${n++}`,
  startedAt: iso,
  endedAt: iso,
  programId: 'foundations',
  programName: 'Foundations',
  level: 0,
  deload: false,
  completed: true,
  rating: 'right',
  discomfort: false,
  durationSeconds: 360,
  tensionSeconds: 100,
  longestHoldSeconds: 5,
  flicks: 16,
  contractions: 30,
  sets: [],
  updatedAt: iso,
  ...extra,
})

describe('ranks', () => {
  it('levels up on a growing curve', () => {
    expect(rankFor(0).level).toBe(1)
    expect(rankFor(xpForLevel(2) - 1).level).toBe(1)
    expect(rankFor(xpForLevel(2)).level).toBe(2)
    expect(rankFor(xpForLevel(12)).title).toBe('Iron')
    const r = rankFor(xpForLevel(3) + 10)
    expect(r.into).toBe(10)
    expect(r.span).toBe(xpForLevel(4) - xpForLevel(3))
  })
})

describe('streak tiers and milestones', () => {
  it('maps streak length to a flame tier', () => {
    expect(flameTier(0)).toBe('out')
    expect(flameTier(2)).toBe('spark')
    expect(flameTier(7)).toBe('blaze')
    expect(flameTier(45)).toBe('legend')
  })
  it('finds the next milestone', () => {
    expect(nextMilestone(0)).toEqual({ target: 3, prev: 0 })
    expect(nextMilestone(7)).toEqual({ target: 14, prev: 7 })
    expect(nextMilestone(400).target).toBe(500)
  })
  it('flags a streak at risk when today is not trained yet', () => {
    const now = new Date(2026, 11, 9, 20, 0)
    const st = streakStatus([s(new Date(2026, 11, 7, 9).toISOString()), s(new Date(2026, 11, 8, 9).toISOString())], now)
    expect(st.current).toBe(2)
    expect(st.atRisk).toBe(true)
    expect(st.msLeft).toBe(4 * 3600_000)
  })
})

describe('xp ledger', () => {
  it('rewards a clean complete session and the daily goal', () => {
    const one = s(new Date(2026, 11, 9, 9).toISOString())
    const l = xpLedger([one], 1, new Date(2026, 11, 9, 12))
    // 40 complete + 30 contractions + 15 clean + 30 daily goal
    expect(l.bySession.get(one.id)!.total).toBe(115)
  })
  it('halves sessions past the daily goal and stops after four', () => {
    const day = (h: number) => s(new Date(2026, 11, 9, h).toISOString())
    const list = [day(8), day(10), day(12), day(14), day(16)]
    const l = xpLedger(list, 1, new Date(2026, 11, 9, 20))
    const xs = list.map((x) => l.bySession.get(x.id)!.total)
    expect(xs[1]).toBeLessThan(xs[0])
    expect(xs[4]).toBe(0)
  })
  it('adds a growing streak bonus', () => {
    const list = [7, 8, 9].map((d) => s(new Date(2026, 11, d, 9).toISOString()))
    const l = xpLedger(list, 1, new Date(2026, 11, 9, 20))
    const items = l.bySession.get(list[2].id)!.items.map((i) => i.label)
    expect(items).toContain('Day 3 streak bonus')
    expect(items).toContain('3-day milestone')
  })
})

describe('weekly quests', () => {
  it('tracks days, goals and contractions for the week', () => {
    const mon = new Date(2026, 11, 7)
    const list = [7, 8, 9, 10, 11].map((d) => s(new Date(2026, 11, d, 9).toISOString(), { contractions: 60 }))
    const q = weeklyQuests(list, mon, 1)
    expect(q.find((x) => x.id === 'days')!.done).toBe(true)
    expect(q.find((x) => x.id === 'goal')!.done).toBe(true)
    // contractions count at most 50 per session
    expect(q.find((x) => x.id === 'reps')!.progress).toBe(250)
  })
})

describe('skipped sessions', () => {
  const set = (done: number, target: number) => ({ blockIndex: 0, exerciseId: 'slow-holds' as const, setIndex: 0, targetReps: target, completedReps: done, targetHoldSeconds: 5, tensionSeconds: 0 })
  it('measures the share of reps actually done', () => {
    expect(repShare({ sets: [set(2, 10), set(8, 10)] })).toBe(0.5)
    expect(repShare({ sets: [], manual: true })).toBe(1)
  })
  it('gives no XP when most of the session was skipped', () => {
    const skipped = s(new Date(2026, 11, 9, 9).toISOString(), { completed: false, contractions: 1, sets: [set(1, 20)] })
    const l = xpLedger([skipped], 1, new Date(2026, 11, 9, 12))
    expect(l.bySession.get(skipped.id)!.items.filter((i) => i.label.includes('session'))).toHaveLength(0)
  })
})
