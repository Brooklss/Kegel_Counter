import { describe, expect, it } from 'vitest'
import { PROGRAMS } from '@/domain/programs'
import { compileWorkout } from '@/domain/timeline'
import { EXERCISES } from '@/domain/exercises'
import { instructionFor } from './instructions'

const SIMPLE = new Set(['Squeeze', 'Hold', 'Let go', 'Rest', 'Breathe', 'Breathe in', 'Breathe out', 'Pulse', 'A bit more', 'Ease down', 'Relax', 'Lock!'])

describe('in-workout instructions', () => {
  it('uses a small set of plain action words, with short hints', () => {
    for (const program of PROGRAMS) {
      const w = compileWorkout(program, program.base)
      for (const step of w.steps) {
        if (step.label === 'Get ready') continue
        const ins = instructionFor(step, 'x', false)
        expect(SIMPLE.has(ins.label), `${step.exerciseId}/${step.label} → ${ins.label}`).toBe(true)
        expect(ins.cue.split(' ').length).toBeLessThanOrEqual(6)
      }
    }
  })
  it('marks squeezes as tight and releases as loose', () => {
    const w = compileWorkout(PROGRAMS[0], PROGRAMS[0].base)
    const squeeze = w.steps.find((x) => x.kind === 'contract' && x.to > 0)!
    const release = w.steps.find((x) => x.kind === 'release')!
    expect(instructionFor(squeeze, 'x', false).tone).toBe('tight')
    expect(instructionFor(release, 'x', false).tone).toBe('loose')
  })
  it('never uses explicit words in discreet mode', () => {
    for (const p of PROGRAMS) {
      for (const step of compileWorkout(p, p.base).steps) {
        const ins = instructionFor(step, 'Part', true, 'Squeeze like you are stopping pee')
        expect(`${ins.label} ${ins.cue} ${ins.say}`).not.toMatch(/penis|pee|balls|erection/i)
      }
    }
  })
  it('gives every exercise one plain spoken sentence', () => {
    for (const e of EXERCISES) expect(e.say.length).toBeGreaterThan(10)
  })
})
