import { describe, expect, it } from 'vitest'
import { compileWorkout, elevatorValues, evalNum, pyramidValues } from './timeline'
import { PROGRAMS, PROGRAM_BY_ID } from './programs'
import { EXERCISES } from './exercises'
import type { ProgramDef } from './types'

const beginner = PROGRAM_BY_ID.beginner

describe('evalNum', () => {
  it('handles literals, params, multipliers and clamps', () => {
    const p = beginner.base
    expect(evalNum(5, p)).toBe(5)
    expect(evalNum({ param: 'holdSeconds' }, p)).toBe(5)
    expect(evalNum({ param: 'holdSeconds', mulParam: 'restRatio' }, p)).toBe(7.5)
    expect(evalNum({ param: 'reps', mul: 0.34, min: 2, round: true }, p)).toBe(2)
    expect(evalNum({ seq: true, max: 4 }, p, 9)).toBe(4)
  })
})

describe('sequences', () => {
  it('builds the classic pyramid', () => {
    expect(pyramidValues(10)).toEqual([3, 5, 7, 10, 7, 5, 3])
    expect(pyramidValues(4)).toEqual([2, 4, 2])
    expect(pyramidValues(2)).toEqual([2])
  })
  it('builds elevator levels up and down', () => {
    expect(elevatorValues(4)).toEqual({ up: [0.25, 0.5, 0.75, 1], down: [0.75, 0.5, 0.25, 0] })
  })
})

describe('compileWorkout', () => {
  it('produces positive-duration steps whose rep ends match sets × reps', () => {
    for (const program of PROGRAMS) {
      const w = compileWorkout(program, program.base)
      expect(w.steps.every((s) => s.seconds > 0)).toBe(true)
      for (const b of w.blocks) {
        expect(b.steps.filter((s) => s.repEnd).length).toBe(b.sets * b.repsPerSet)
      }
      expect(w.totalSeconds).toBeCloseTo(w.steps.reduce((a, s) => a + s.seconds, 0), 1)
    }
  })

  it('always releases at least as long as it holds in slow holds', () => {
    const w = compileWorkout({ blocks: [{ exercise: 'slow-holds' }] }, { ...beginner.base, holdSeconds: 10, restRatio: 1 })
    const steps = w.steps
    steps.forEach((s, i) => {
      if (s.kind === 'hold') expect(steps[i + 1].seconds).toBeGreaterThanOrEqual(s.seconds)
    })
  })

  it('chains intensities so every step starts where the last ended', () => {
    const w = compileWorkout(PROGRAM_BY_ID.advanced, PROGRAM_BY_ID.advanced.base)
    for (let i = 1; i < w.steps.length; i++) expect(w.steps[i].from).toBe(w.steps[i - 1].to)
  })

  it('relaxation work lengthens (negative intensity) and never counts as tension', () => {
    const w = compileWorkout({ blocks: [{ exercise: 'reverse-kegel' }] }, beginner.base)
    expect(w.steps.some((s) => s.to < 0)).toBe(true)
    expect(w.tensionSeconds).toBe(0)
  })

  it('scales intensity for gentle blocks', () => {
    const p: Pick<ProgramDef, 'blocks'> = { blocks: [{ exercise: 'slow-holds', intensityScale: 0.5 }] }
    const max = Math.max(...compileWorkout(p, beginner.base).steps.map((s) => s.to))
    expect(max).toBe(0.5)
  })

  it('has every exercise defined with at least one phase', () => {
    for (const ex of EXERCISES) expect(ex.rep.length + (ex.sequence ? 1 : 0)).toBeGreaterThan(0)
  })
})
