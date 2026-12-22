import { describe, expect, it } from 'vitest'
import {
  checkInStreak,
  cleanDayTotals,
  cleanStreak,
  defaultRecovery,
  insights,
  isRiskyNow,
  mergeRecovery,
  nextQuitMilestone,
  RECOVERY_LESSONS,
  HELP_RESOURCES,
  recoveryBadges,
  recoveryXp,
  type RecoveryEvent,
  type RecoveryState,
} from './recovery'

const at = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString()

function rec(patch: Partial<RecoveryState> = {}): RecoveryState {
  return { ...defaultRecovery(at('2026-12-01', 0)), enabled: true, ...patch }
}
const urge = (id: string, d: string, h = 22, triggers = ['Bored']): RecoveryEvent => ({ id, kind: 'urge', at: at(d, h), updatedAt: at(d, h), intensity: 3, triggers })
const slip = (id: string, d: string, h = 23, triggers = ['Late at night']): RecoveryEvent => ({ id, kind: 'slip', at: at(d, h), updatedAt: at(d, h), triggers })
const checkin = (id: string, day: string, updatedAt = at(day, 9)): RecoveryEvent => ({ id, kind: 'checkin', day, at: at(day, 9), updatedAt, mood: 4, urge: 1, pledged: true })

describe('clean streak', () => {
  it('counts from the start date with no slips', () => {
    const s = cleanStreak(rec(), new Date(at('2026-12-11', 6)))
    expect(s.days).toBe(10)
    expect(s.hours).toBe(6)
    expect(s.bestDays).toBe(10)
  })

  it('restarts at the last slip but keeps the best run', () => {
    const r = rec({ events: [slip('a', '2026-12-08', 0)] })
    const s = cleanStreak(r, new Date(at('2026-12-10', 0)))
    expect(s.days).toBe(2)
    expect(s.runs).toEqual([7, 2])
    expect(s.bestDays).toBe(7)
  })

  it('ignores slips from before the start date', () => {
    const r = rec({ events: [slip('a', '2026-11-20')] })
    expect(cleanStreak(r, new Date(at('2026-12-05', 0))).days).toBe(4)
  })

  it('counts clean days, leaving out today and slip days', () => {
    const r = rec({ events: [slip('a', '2026-12-03')] })
    expect(cleanDayTotals(r, new Date(at('2026-12-06')))).toEqual({ clean: 4, tracked: 5 })
  })
})

describe('milestones and badges', () => {
  it('finds the next milestone', () => {
    expect(nextQuitMilestone(0)).toEqual({ target: 1, prev: 0 })
    expect(nextQuitMilestone(8)).toEqual({ target: 14, prev: 7 })
    expect(nextQuitMilestone(400)).toEqual({ target: 500, prev: 365 })
  })

  it('earns a comeback badge three days after a slip', () => {
    const r = rec({ events: [slip('a', '2026-12-05', 0)] })
    const earned = (d: string) => recoveryBadges(r, new Date(at(d, 1))).find((b) => b.id === 'comeback')!.earned
    expect(earned('2026-12-07')).toBe(false)
    expect(earned('2026-12-08')).toBe(true)
  })
})

describe('check-ins', () => {
  it('counts days in a row, even before today is done', () => {
    const r = rec({ events: [checkin('a', '2026-12-04'), checkin('b', '2026-12-05'), checkin('c', '2026-12-06')] })
    expect(checkInStreak(r, new Date(at('2026-12-06', 20)))).toBe(3)
    expect(checkInStreak(r, new Date(at('2026-12-07', 8)))).toBe(3)
    expect(checkInStreak(r, new Date(at('2026-12-08', 8)))).toBe(0)
  })
})

describe('insights', () => {
  it('ranks triggers and finds the risky time', () => {
    const r = rec({ events: [urge('a', '2026-12-05', 22), urge('b', '2026-12-06', 23, ['Bored', 'Alone at home']), slip('c', '2026-12-07', 23, ['Bored'])] })
    const i = insights(r, new Date(at('2026-12-08')))
    expect(i.urgesBeaten).toBe(2)
    expect(i.slips).toBe(1)
    expect(i.resistRate).toBeCloseTo(2 / 3)
    expect(i.triggers[0]).toEqual({ label: 'Bored', count: 3, slips: 1 })
    expect(i.times.find((t) => t.label === 'Late')!.count).toBe(3)
  })
})

describe('xp', () => {
  it('is zero while the tracker is off', () => {
    expect(recoveryXp(rec({ enabled: false }), new Date(at('2026-12-30'))).total).toBe(0)
  })

  it('caps urge XP at three a day', () => {
    const r = rec({ events: ['a', 'b', 'c', 'd', 'e'].map((id) => urge(id, '2026-12-02')) })
    expect(recoveryXp(r, new Date(at('2026-12-02', 23))).urges).toBe(30)
  })
})

describe('merge', () => {
  it('unions entries, honours deletes and keeps the newer plan', () => {
    const local = rec({ reasons: ['old'], profileUpdatedAt: at('2026-12-02'), events: [urge('a', '2026-12-02'), urge('x', '2026-12-02')], deletedIds: ['b'] })
    const remote = rec({ reasons: ['new'], profileUpdatedAt: at('2026-12-03'), events: [urge('b', '2026-12-03'), slip('c', '2026-12-04')], deletedIds: ['x'] })
    const m = mergeRecovery(local, remote)
    expect(m.reasons).toEqual(['new'])
    expect(m.events.map((e) => e.id).sort()).toEqual(['a', 'c'])
    expect(new Set(m.deletedIds)).toEqual(new Set(['b', 'x']))
  })

  it('keeps one check-in per day', () => {
    const m = mergeRecovery(rec({ events: [checkin('a', '2026-12-05', at('2026-12-05', 9))] }), rec({ events: [checkin('b', '2026-12-05', at('2026-12-05', 10))] }))
    expect(m.events.map((e) => e.id)).toEqual(['b'])
  })

  it('never brings erased entries back, however many there were', () => {
    const many = Array.from({ length: 800 }, (_, i) => urge(`u${i}`, '2026-12-02'))
    const erased = { ...defaultRecovery(at('2026-12-10')), profileUpdatedAt: at('2026-12-10'), erasedAt: at('2026-12-10') }
    const m = mergeRecovery(erased, rec({ events: [...many, urge('later', '2026-12-11')] }))
    expect(m.events.map((e) => e.id)).toEqual(['later'])
    expect(m.enabled).toBe(false)
    expect(mergeRecovery(rec({ events: many }), m).events.map((e) => e.id)).toEqual(['later'])
  })

  it('leaves local data alone when the account has none', () => {
    const local = rec({ reasons: ['mine'] })
    expect(mergeRecovery(local, undefined)).toBe(local)
  })
})

describe('lessons and help', () => {
  it('provides discreet variants that avoid explicit terms', () => {
    expect(RECOVERY_LESSONS.length).toBeGreaterThanOrEqual(5)
    expect(HELP_RESOURCES.length).toBeGreaterThanOrEqual(4)
    for (const l of RECOVERY_LESSONS) {
      const joined = [l.discreetTitle, l.discreetSummary, ...l.discreetPoints].join(' ')
      expect(joined).not.toMatch(/porn|erect|masturb|ejaculat|penis/i)
    }
  })
})

describe('risky time', () => {
  it('warns only inside the busiest time of day', () => {
    const r = rec({ events: [urge('a', '2026-12-05', 22), urge('b', '2026-12-06', 23)] })
    expect(isRiskyNow(r, new Date(at('2026-12-07', 21)))).toBe(true)
    expect(isRiskyNow(r, new Date(at('2026-12-07', 9)))).toBe(false)
    expect(isRiskyNow(rec(), new Date(at('2026-12-07', 21)))).toBe(false)
  })
})
