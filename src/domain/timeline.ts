import { TRAINING } from '@/config/training'
import { EXERCISE_BY_ID } from './exercises'
import type { CompiledBlock, CompiledWorkout, CueKind, Num, PhaseTemplate, ProgramDef, Step, TrainingParams } from './types'

/** Evaluate a data-defined number against the current params (and sequence value). */
export function evalNum(n: Num, params: TrainingParams, seq?: number): number {
  if (typeof n === 'number') return n
  const base = n.seq ? (seq ?? 0) : n.param ? params[n.param] : 1
  let v = base * (n.mul ?? 1) * (n.mulParam ? params[n.mulParam] : 1) + (n.add ?? 0)
  if (n.round) v = Math.round(v)
  if (n.min != null) v = Math.max(n.min, v)
  if (n.max != null) v = Math.min(n.max, v)
  return v
}

/** Hold times for a pyramid that peaks at `peak`: e.g. 10 → 3,5,7,10,7,5,3. */
export function pyramidValues(peak: number): number[] {
  const p = Math.max(1, Math.round(peak))
  if (p <= 2) return [p]
  const start = p < 6 ? 2 : 3
  const asc: number[] = []
  for (let v = start; v <= p - 2; v += 2) asc.push(v)
  return [...asc, p, ...[...asc].reverse()]
}

/** Elevator levels as fractions: 4 → up [.25,.5,.75,1], down [.75,.5,.25,0]. */
export function elevatorValues(levels: number): { up: number[]; down: number[] } {
  const L = Math.max(1, Math.round(levels))
  const up = Array.from({ length: L }, (_, i) => (i + 1) / L)
  const down = Array.from({ length: L }, (_, i) => (L - 1 - i) / L)
  return { up, down }
}

const CUE_BY_KIND: Record<PhaseTemplate['kind'], CueKind> = {
  contract: 'squeeze',
  hold: 'hold',
  release: 'release',
  rest: 'rest',
}

type Expanded = { tpl: PhaseTemplate; seq?: number; n?: number; N?: number }

function expandRep(exerciseId: keyof typeof EXERCISE_BY_ID, params: TrainingParams): Expanded[] {
  const ex = EXERCISE_BY_ID[exerciseId]
  const out: Expanded[] = []
  const seq = ex.sequence
  if (seq?.kind === 'pyramid') {
    const values = pyramidValues(evalNum(seq.peak, params))
    values.forEach((v, i) => seq.each.forEach((tpl) => out.push({ tpl, seq: v, n: i + 1, N: values.length })))
  } else if (seq?.kind === 'elevator') {
    const { up, down } = elevatorValues(evalNum(seq.levels, params))
    up.forEach((v, i) => seq.up.forEach((tpl) => out.push({ tpl, seq: v, n: i + 1, N: up.length })))
    down.forEach((v, i) => seq.down.forEach((tpl) => out.push({ tpl, seq: v, n: down.length - i - 1, N: up.length })))
  }
  ex.rep.forEach((tpl) => out.push({ tpl }))
  return out
}

const round1 = (x: number) => Math.round(x * 10) / 10

/** Exercises whose squeezes count as quality contractions (breathing and relaxation work don't). */
export const QUALITY_COUNTS = new Set(['hold', 'flick'])

export function isQualityExercise(exerciseId: keyof typeof EXERCISE_BY_ID): boolean {
  return QUALITY_COUNTS.has(EXERCISE_BY_ID[exerciseId].counts)
}

/** Turn a program + params into a flat, timed list of steps for the player. */
export function compileWorkout(program: Pick<ProgramDef, 'blocks'>, params: TrainingParams): CompiledWorkout {
  const blocks: CompiledBlock[] = []
  const steps: Step[] = []
  let prev = 0

  program.blocks.forEach((block, blockIndex) => {
    const ex = EXERCISE_BY_ID[block.exercise]
    if (!ex) return
    const sets = Math.max(1, Math.round(evalNum(block.sets ?? ex.sets, params)))
    const reps = Math.max(1, Math.round(evalNum(block.reps ?? ex.reps, params)))
    const scale = block.intensityScale ?? 1
    const levels = ex.sequence?.kind === 'elevator' ? Math.round(evalNum(ex.sequence.levels, params)) : undefined
    const blockSteps: Step[] = []

    const push = (s: Step) => {
      blockSteps.push(s)
      prev = s.to
    }

    push({
      kind: 'rest',
      seconds: TRAINING.getReadySeconds,
      from: prev,
      to: 0,
      label: 'Get ready',
      sub: ex.name,
      breath: 'natural',
      cue: 'rest',
      blockIndex,
      exerciseId: ex.id,
      setIndex: 0,
      repIndex: -1,
      repEnd: false,
      tension: false,
      levels,
    })

    const expanded = expandRep(ex.id, params)
    for (let s = 0; s < sets; s++) {
      for (let r = 0; r < reps; r++) {
        expanded.forEach((e, i) => {
          let to = evalNum(e.tpl.intensity, params, e.seq)
          if (to > 0) to *= scale
          const seconds = Math.max(0.3, round1(evalNum(e.tpl.seconds, params, e.seq)))
          const label = (e.tpl.label ?? defaultLabel(e.tpl.kind)).replace('{n}', String(e.n ?? '')).replace('{N}', String(e.N ?? ''))
          const sub = `${ex.name} · ${r + 1} of ${reps}${sets > 1 ? ` · set ${s + 1} of ${sets}` : ''}`
          push({
            kind: e.tpl.kind,
            seconds,
            from: prev,
            to,
            label,
            sub,
            breath: e.tpl.breath ?? 'natural',
            cue: e.tpl.cue === 'lock' ? 'lock' : CUE_BY_KIND[e.tpl.kind],
            blockIndex,
            exerciseId: ex.id,
            setIndex: s,
            repIndex: r,
            repEnd: i === expanded.length - 1,
            tension: (e.tpl.kind === 'contract' || e.tpl.kind === 'hold') && to > 0,
            levels,
          })
        })
      }
      const setRest = evalNum(ex.setRest, params)
      if (s < sets - 1 && setRest > 0) {
        const between = { blockIndex, exerciseId: ex.id, setIndex: s, repIndex: -1, repEnd: false, tension: false, levels }
        const nextSet = `Next: set ${s + 2} of ${sets}`
        let rest = setRest
        // Long set breaks become a guided reverse Kegel: lengthen the floor so fatigue
        // doesn't build into tightness (hypertonicity) across the session.
        if (setRest >= TRAINING.relaxBetweenSetsMinSeconds) {
          push({ ...between, kind: 'release', seconds: 5, from: prev, to: -0.5, label: 'Drop & breathe', sub: `Reverse Kegel · ${nextSet}`, breath: 'in', cue: 'release' })
          push({ ...between, kind: 'release', seconds: 4, from: prev, to: 0, label: 'Soften', sub: `Reverse Kegel · ${nextSet}`, breath: 'out', cue: 'rest' })
          rest -= 9
        }
        if (rest > 0) push({ ...between, kind: 'rest', seconds: rest, from: prev, to: 0, label: 'Rest', sub: nextSet, breath: 'natural', cue: 'rest' })
      }
    }

    const holdSeconds = blockSteps.reduce((m, st) => (st.kind === 'hold' && st.to > 0 ? Math.max(m, st.seconds) : m), 0)
    blocks.push({
      index: blockIndex,
      exerciseId: ex.id,
      name: ex.name,
      sets,
      repsPerSet: reps,
      holdSeconds,
      steps: blockSteps,
      seconds: round1(blockSteps.reduce((a, st) => a + st.seconds, 0)),
    })
    steps.push(...blockSteps)
  })

  return {
    blocks,
    steps,
    totalSeconds: round1(steps.reduce((a, s) => a + s.seconds, 0)),
    tensionSeconds: round1(steps.reduce((a, s) => a + (s.tension ? s.seconds : 0), 0)),
    contractions: steps.filter((s) => s.kind === 'contract' && s.from <= 0.05 && s.to > 0 && QUALITY_COUNTS.has(EXERCISE_BY_ID[s.exerciseId].counts)).length,
  }
}

function defaultLabel(kind: PhaseTemplate['kind']): string {
  return { contract: 'Squeeze', hold: 'Hold', release: 'Release', rest: 'Rest' }[kind]
}
