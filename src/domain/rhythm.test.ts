import { describe, expect, it } from 'vitest'
import { makePattern, RhythmScorer, targetOn } from './rhythm'

describe('rhythm', () => {
  it('creates squeezes with rests at least as long as each squeeze', () => {
    const p = makePattern(60, 42)
    expect(p.length).toBeGreaterThan(5)
    for (let i = 1; i < p.length; i++) {
      const prevLen = p[i - 1].end - p[i - 1].start
      expect(p[i].start - p[i - 1].end).toBeGreaterThanOrEqual(Math.min(1.5, prevLen))
    }
    expect(p.at(-1)!.end).toBeLessThanOrEqual(59)
  })
  it('scores perfect following at 100 and doing nothing well below', () => {
    const p = makePattern(60, 7)
    const perfect = new RhythmScorer(p)
    const idle = new RhythmScorer(p)
    for (let t = 0; t < 60; t += 1 / 60) {
      perfect.sample(t, 1 / 60, targetOn(p, t))
      idle.sample(t, 1 / 60, false)
    }
    expect(perfect.accuracy).toBe(100)
    expect(idle.accuracy).toBeLessThan(80)
  })
  it('scales hold length when maxHold is provided', () => {
    const p = makePattern(60, 42, { maxHold: 9 })
    expect(p.some((w) => w.end - w.start > 6)).toBe(true)
  })
})
