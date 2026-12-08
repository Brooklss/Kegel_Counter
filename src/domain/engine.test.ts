import { describe, expect, it } from 'vitest'
import { TRAINING } from '@/config/training'
import {
  applyDeload,
  applyRating,
  isDeloadDue,
  isDeloadWeek,
  levelAssessment,
  maxLevel,
  newProgramState,
  nextStep,
  paramsForLevel,
  planSession,
  retestDue,
  startingLevel,
  withinCaps,
} from './engine'
import { ensureRelaxation, hasRelaxation, PROGRAMS, PROGRAM_BY_ID } from './programs'
import { compileWorkout } from './timeline'
import type { ProgramState, ProgressionVar, Rating, SessionLog } from './types'

const beginner = PROGRAM_BY_ID.beginner
const START = '2026-01-05T09:00:00' // a Monday, local time
const day = (n: number, hour = 9) => {
  const d = new Date(START)
  d.setDate(d.getDate() + n)
  d.setHours(hour)
  return d.toISOString()
}
const rate = (state: ProgramState, rating: Rating, at: string, discomfort = false, completed = true) =>
  applyRating(PROGRAM_BY_ID[state.programId], state, { rating, discomfort, completed, at, adaptive: true })

describe('programs', () => {
  it('every built-in program includes relaxation work', () => {
    for (const p of PROGRAMS) expect(hasRelaxation(p), p.id).toBe(true)
  })
  it('custom programs get relaxation added automatically', () => {
    const custom = ensureRelaxation({ ...beginner, id: 'x', blocks: [{ exercise: 'slow-holds' }] })
    expect(hasRelaxation(custom)).toBe(true)
  })
  it('base params are inside every cap, and each program can progress', () => {
    for (const p of PROGRAMS) {
      expect(withinCaps(p, p.base), p.id).toBe(true)
      expect(maxLevel(p), p.id).toBeGreaterThan(3)
    }
  })
})

describe('level → params', () => {
  it('level 0 is the base', () => {
    expect(paramsForLevel(beginner, 0)).toEqual(beginner.base)
  })

  it('each level changes exactly one variable by one step, rotating through the order', () => {
    const changed: ProgressionVar[] = []
    for (let L = 1; L <= 6; L++) {
      const a = paramsForLevel(beginner, L - 1)
      const b = paramsForLevel(beginner, L)
      const diffs = (Object.keys(a) as ProgressionVar[]).filter((k) => a[k] !== b[k])
      expect(diffs).toHaveLength(1)
      const v = diffs[0]
      expect(b[v] - a[v]).toBeCloseTo(TRAINING.steps[v])
      changed.push(v)
    }
    expect(changed.slice(0, 3)).toEqual(['holdSeconds', 'reps', 'flicks'])
  })

  it('keeps every session within the quality-contraction cap, starting near the target', () => {
    for (const p of PROGRAMS) {
      if (p.id === 'relaxation') continue
      expect(compileWorkout(p, p.base).contractions).toBeGreaterThanOrEqual(TRAINING.session.targetContractions - 5)
      for (let L = 0; L <= maxLevel(p); L++) expect(compileWorkout(p, paramsForLevel(p, L)).contractions).toBeLessThanOrEqual(TRAINING.session.maxContractions)
    }
  })

  it('puts a guided reverse Kegel between sets', () => {
    const steps = compileWorkout(beginner, beginner.base).steps
    const i = steps.findIndex((s) => s.label === 'Drop & breathe')
    expect(i).toBeGreaterThan(0)
    expect(steps[i].to).toBeLessThan(0)
    expect(steps[i].tension).toBe(false)
  })

  it('never breaks a hard cap at any level, for any program', () => {
    for (const p of PROGRAMS) {
      for (let L = 0; L <= maxLevel(p); L++) {
        const params = paramsForLevel(p, L)
        expect(params.holdSeconds).toBeLessThanOrEqual(TRAINING.caps.holdSeconds.max)
        expect(params.restRatio).toBeGreaterThanOrEqual(1)
        const w = compileWorkout(p, params)
        expect(w.totalSeconds).toBeLessThanOrEqual(TRAINING.maxSessionSeconds)
        expect(w.contractions * params.sessionsPerDay).toBeLessThanOrEqual(TRAINING.daily.maxContractions)
        expect(w.tensionSeconds * params.sessionsPerDay).toBeLessThanOrEqual(TRAINING.daily.maxTensionSeconds)
      }
    }
  })

  it('clamps levels beyond the max', () => {
    expect(paramsForLevel(beginner, 9999)).toEqual(paramsForLevel(beginner, maxLevel(beginner)))
    expect(nextStep(beginner, maxLevel(beginner))).toBeNull()
  })

  it('nextStep reports the variable that will change', () => {
    expect(nextStep(beginner, 0)).toEqual({ variable: 'holdSeconds', from: 5, to: 6 })
  })
})

describe('rating rules', () => {
  const fresh = () => newProgramState('beginner', day(0))

  it('a clean, complete session → the next one steps up one variable', () => {
    let r = rate(fresh(), 'easy', day(1))
    expect(r.outcome.change).toBe('up')
    expect(r.outcome.variable).toBe('holdSeconds')
    expect(r.state.level).toBe(1)
    expect(r.state.lastProgressionAt).toBe(day(1))
    r = rate(r.state, 'right', day(1, 18))
    expect(r.outcome.change).toBe('up')
    expect(r.state.level).toBe(2)
  })

  it('hard → hold steady at the same prescription', () => {
    let r = rate(fresh(), 'hard', day(1))
    expect(r.outcome.change).toBe('repeat')
    expect(r.state.level).toBe(0)
    r = rate(r.state, 'right', day(2))
    expect(r.state.level).toBe(1)
  })

  it('partial session → hold steady, even if it felt easy', () => {
    const r = rate({ ...fresh(), level: 3 }, 'easy', day(1), false, false)
    expect(r.outcome.change).toBe('partial')
    expect(r.state.level).toBe(3)
    expect(r.state.lastChange?.recovery).toBeFalsy()
  })

  it('fatigue → step back one level and make the next session a recovery session', () => {
    const s = { ...fresh(), level: 4 }
    const r = rate(s, 'failed', day(1))
    expect(r.outcome.change).toBe('down')
    expect(r.outcome.recovery).toBe(true)
    expect(r.state.level).toBe(3)
    const normal = planSession(beginner, { ...s, level: 3 }, new Date(day(2)))
    const recovery = planSession(beginner, r.state, new Date(day(2)))
    expect(recovery.recovery).toBe(true)
    expect(recovery.workout.contractions).toBeLessThan(normal.workout.contractions)
    expect(recovery.params.relaxReps).toBe(normal.params.relaxReps + TRAINING.recoveryExtraRelaxReps)
  })

  it('a clean recovery session clears recovery without stepping up; the next clean one progresses', () => {
    let r = rate({ ...fresh(), level: 4 }, 'failed', day(1))
    r = rate(r.state, 'easy', day(2))
    expect(r.outcome.change).toBe('repeat')
    expect(r.state.level).toBe(3)
    expect(planSession(beginner, r.state, new Date(day(3))).recovery).toBe(false)
    r = rate(r.state, 'easy', day(3))
    expect(r.state.level).toBe(4)
  })

  it('discomfort → step back even if rated easy', () => {
    const s = { ...fresh(), level: 2 }
    const r = rate(s, 'easy', day(1), true)
    expect(r.state.level).toBe(1)
  })

  it('never goes below level 0', () => {
    const r = rate(fresh(), 'failed', day(1))
    expect(r.state.level).toBe(0)
    expect(r.outcome.change).toBe('repeat')
  })

  it('does not change level when automatic progression is off', () => {
    const s = fresh()
    let r = applyRating(beginner, s, { rating: 'easy', discomfort: false, at: day(1), adaptive: false })
    r = applyRating(beginner, r.state, { rating: 'easy', discomfort: false, at: day(2), adaptive: false })
    expect(r.state.level).toBe(0)
  })

  it('stops at the top level', () => {
    const top = maxLevel(beginner)
    let r = rate({ ...fresh(), level: top }, 'easy', day(1))
    r = rate(r.state, 'easy', day(2))
    expect(r.state.level).toBe(top)
    expect(r.outcome.change).toBe('maxed')
  })
})

describe('deload weeks', () => {
  it('every 4th week is a deload week', () => {
    const at = (n: number) => new Date(day(n))
    expect(isDeloadWeek(START, at(0))).toBe(false)
    expect(isDeloadWeek(START, at(20))).toBe(false)
    expect(isDeloadWeek(START, at(21))).toBe(true)
    expect(isDeloadWeek(START, at(27))).toBe(true)
    expect(isDeloadWeek(START, at(28))).toBe(false)
    expect(isDeloadWeek(START, at(49))).toBe(true)
  })

  it('cuts volume to roughly 70%', () => {
    const p = paramsForLevel(PROGRAM_BY_ID.intermediate, 8)
    const full = compileWorkout(PROGRAM_BY_ID.intermediate, p)
    const light = compileWorkout(PROGRAM_BY_ID.intermediate, applyDeload(p))
    const ratio = light.contractions / full.contractions
    expect(ratio).toBeGreaterThan(0.6)
    expect(ratio).toBeLessThan(0.85)
  })

  it('plans deload sessions and pauses progression during them', () => {
    const s = newProgramState('beginner', START)
    expect(planSession(beginner, s, new Date(day(22))).deload).toBe(true)
    let r = rate(s, 'easy', day(22))
    r = rate(r.state, 'easy', day(23))
    expect(r.state.level).toBe(0)
    expect(r.outcome.change).toBe('deload')
    r = rate(r.state, 'easy', day(28)) // first session after the deload week
    expect(r.state.level).toBe(1)
  })

  it('deloads based on active training weeks when session history is provided', () => {
    const mk = (n: number): SessionLog => ({
      id: `s-${n}`,
      startedAt: day(n),
      endedAt: day(n),
      programId: 'beginner',
      programName: 'Foundations',
      level: 0,
      deload: false,
      completed: true,
      discomfort: false,
      durationSeconds: 300,
      tensionSeconds: 60,
      longestHoldSeconds: 5,
      flicks: 8,
      contractions: 20,
      sets: [],
      updatedAt: day(n),
    })
    // Only trained in Week 0, skipped Weeks 1 and 2 → Week 3 should NOT be a deload.
    expect(isDeloadDue(START, new Date(day(22)), [mk(0)])).toBe(false)
    // Trained in Weeks 0, 1, 2 → Week 3 IS a deload.
    expect(isDeloadDue(START, new Date(day(22)), [mk(0), mk(7), mk(14)])).toBe(true)
    // After a 15-day layoff, comeback week is NOT forced into deload.
    expect(isDeloadDue(START, new Date(day(30)), [mk(0), mk(7), mk(14)])).toBe(false)
  })
})

describe('safety', () => {
  it('two discomfort flags within a week → physio note and switch to relaxation', () => {
    let r = rate(newProgramState('beginner', START), 'right', day(1), true)
    expect(r.outcome.suggestPhysio).toBe(false)
    r = rate(r.state, 'right', day(5), true)
    expect(r.outcome.suggestPhysio).toBe(true)
    expect(r.outcome.switchTo).toBe('relaxation')
  })

  it('flags far apart do not trigger the note', () => {
    let r = rate(newProgramState('beginner', START), 'right', day(1), true)
    r = rate(r.state, 'right', day(12), true)
    expect(r.outcome.suggestPhysio).toBe(false)
  })

  it('does not "switch" users already on the relaxation program', () => {
    let r = rate(newProgramState('relaxation', START), 'right', day(1), true)
    r = rate(r.state, 'right', day(2), true)
    expect(r.outcome.suggestPhysio).toBe(true)
    expect(r.outcome.switchTo).toBeUndefined()
  })
})

describe('baseline', () => {
  it('weak baseline starts at level 0', () => {
    expect(startingLevel(beginner, { longestHoldSeconds: 2, flicksIn10s: 3 })).toBe(0)
  })
  it('strong baseline starts higher but within the start cap', () => {
    const L = startingLevel(beginner, { longestHoldSeconds: 12, flicksIn10s: 12 })
    expect(L).toBeGreaterThan(0)
    expect(L).toBeLessThanOrEqual(TRAINING.maxStartLevel)
    expect(paramsForLevel(beginner, L).holdSeconds).toBeLessThanOrEqual(12 * TRAINING.baselineHoldFactor)
  })
  it('re-test is due after 4 weeks', () => {
    expect(retestDue(undefined)).toBe(true)
    expect(retestDue(day(0), new Date(day(27)))).toBe(false)
    expect(retestDue(day(0), new Date(day(28, 10)))).toBe(true)
  })
  it('ignores unused flick metric on hold-only custom programs', () => {
    const holdOnly = { ...beginner, id: 'hold-only', progression: ['holdSeconds', 'reps'] as ProgressionVar[], blocks: [{ exercise: 'slow-holds' as const }, { exercise: 'reverse-kegel' as const }] }
    const L = startingLevel(holdOnly, { longestHoldSeconds: 15, flicksIn10s: 2 })
    expect(L).toBeGreaterThan(0)
  })
})

describe('levelAssessment', () => {
  it('reports new level when no rated sessions exist and summarizes Easy/Normal/Hard counts', () => {
    expect(levelAssessment([], 'beginner', 1).count).toBe(0)
    const mk = (id: string, rating: Rating, offsetDays: number): SessionLog => ({
      id,
      startedAt: day(offsetDays),
      endedAt: day(offsetDays),
      programId: 'beginner',
      programName: 'Foundations',
      level: 1,
      deload: false,
      completed: true,
      rating,
      discomfort: false,
      durationSeconds: 300,
      tensionSeconds: 60,
      longestHoldSeconds: 5,
      flicks: 8,
      contractions: 20,
      sets: [],
      updatedAt: day(offsetDays),
    })
    const res = levelAssessment([mk('a', 'hard', 1), mk('b', 'right', 2)], 'beginner', 1)
    expect(res.count).toBe(2)
    expect(res.latest).toBe('right')
    expect(res.counts.hard).toBe(1)
    expect(res.counts.right).toBe(1)
    expect(res.summary).toContain('Normal')
  })
})
