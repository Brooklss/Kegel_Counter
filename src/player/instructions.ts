import type { ExerciseId, Step } from '@/domain/types'

// What to do right now, in plain words, for every phase of every exercise.
// Discreet mode uses neutral words that don't say what the exercise is for.

type Kind = Step['kind']
type Cues = Partial<Record<Kind, string>>

const BY_EXERCISE: Record<ExerciseId, Cues> = {
  'breath-sync': { contract: 'Breathe out slowly and gently lift', release: 'Breathe in and let everything drop' },
  'slow-holds': {
    contract: 'Tighten the base of the penis, as if stopping urine',
    hold: 'Keep it tight and keep breathing',
    release: 'Let go completely and rest',
  },
  pyramid: { contract: 'Tighten the base of the penis', hold: 'Keep it tight and keep breathing', release: 'Let go completely and rest' },
  'endurance-ladder': { contract: 'Squeeze to about 70–80%, not maximum', hold: 'Hold it steady and keep breathing', release: 'Release slowly and rest' },
  'quick-flicks': { contract: 'Squeeze hard and fast', release: 'Let go fully' },
  pulses: { contract: 'Light, quick pulse', release: 'Let go' },
  elevator: { contract: 'Tighten a little more', hold: 'Hold at this level', release: 'Lower one level, slowly', rest: 'Breathe and relax fully' },
  knack: { rest: 'Breathe and stay loose', contract: 'Squeeze hard', hold: 'Lock it: hold tight', release: 'Release and breathe out slowly' },
  'reverse-kegel': { release: 'Breathe in deeply and let the floor soften and drop', rest: 'Breathe normally' },
}

const NEUTRAL_LABEL: Record<Kind, string> = { contract: 'Tighten', hold: 'Hold', release: 'Relax', rest: 'Rest' }

export interface Instruction {
  /** Big word on screen. */
  label: string
  /** One line saying exactly what to do. */
  cue: string
}

export function instructionFor(step: Step, exerciseName: string, discreet: boolean): Instruction {
  if (step.label === 'Get ready') return { label: discreet ? 'Get ready' : exerciseName, cue: discreet ? 'Relax and breathe' : 'Get ready' }
  // Guided reverse Kegel between sets.
  if (step.label === 'Drop & breathe') return { label: discreet ? 'Breathe in' : 'Drop', cue: discreet ? 'Slow breath in, relax' : 'Reverse Kegel: breathe in and let the floor drop' }
  if (step.label === 'Soften') return { label: discreet ? 'Breathe out' : 'Soften', cue: 'Breathe out slowly' }
  if (step.repIndex === -1 && step.kind === 'rest') return { label: 'Rest', cue: 'Relax completely. Next set coming up' }

  if (discreet) {
    const label = step.to < 0 ? 'Breathe in' : NEUTRAL_LABEL[step.kind]
    return { label, cue: step.breath === 'in' ? 'Breathe in' : step.breath === 'out' ? 'Breathe out' : 'Keep breathing' }
  }
  const cues = BY_EXERCISE[step.exerciseId]
  const cue = step.exerciseId === 'reverse-kegel' && step.kind === 'release' && step.to >= 0 ? 'Breathe out slowly' : (cues[step.kind] ?? '')
  return { label: step.label, cue }
}

/** "Rep 3 of 8 · Set 1 of 2" for the current step, or null between reps. */
export function progressLabel(step: Step, repsPerSet: number, sets: number): string | null {
  if (step.repIndex < 0) return null
  return `Rep ${step.repIndex + 1} of ${repsPerSet}${sets > 1 ? ` · Set ${step.setIndex + 1} of ${sets}` : ''}`
}
