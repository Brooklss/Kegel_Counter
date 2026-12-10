import type { ExerciseId, Step } from '@/domain/types'

// What to do right now, in as few plain words as possible, so it can be read
// at a glance (or heard) while training. Every exercise uses the same small
// set of action words: Squeeze, Hold, Let go, Breathe in/out, Rest.
// Discreet mode swaps in neutral words that don't say what the exercise is for.

export type Tone = 'tight' | 'loose' | 'rest'

export interface Instruction {
  /** One big action word or two. */
  label: string
  /** A hint of a few words. */
  cue: string
  /** Drives the screen colour: tight = squeeze, loose = let go, rest = nothing to do. */
  tone: Tone
  /** What to say out loud when the step starts ('' = stay quiet, the beep is enough). */
  say: string
}

type Parts = { label: string; cue: string; say?: string }
type Kind = Step['kind']

const SQUEEZE_HINT: Partial<Record<ExerciseId, string>> = {
  'slow-holds': 'Like stopping pee',
  pyramid: 'Like stopping pee',
  'quick-flicks': 'Hard and fast',
  'endurance-ladder': 'About ¾ strength',
  knack: 'Hard',
}

function plain(step: Step): Parts {
  const id = step.exerciseId
  const k: Kind = step.kind
  const firstRep = step.repIndex === 0 && step.setIndex === 0

  switch (id) {
    case 'breath-sync':
      return k === 'contract'
        ? { label: 'Breathe out', cue: 'Gently squeeze', say: 'Breathe out, gently squeeze' }
        : { label: 'Breathe in', cue: 'Let go', say: 'Breathe in, let go' }
    case 'reverse-kegel':
      if (k === 'release' && step.to < 0) return { label: 'Let go', cue: 'Breathe in, relax down there', say: 'Breathe in, and let it drop' }
      if (k === 'release') return { label: 'Breathe out', cue: 'Stay relaxed', say: 'Breathe out' }
      return { label: 'Breathe', cue: 'Normal breathing', say: '' }
    case 'pulses':
      return { label: 'Pulse', cue: 'Light and quick, to the beat', say: firstRep && k === 'contract' ? 'Light pulses, follow the beat' : '' }
    case 'quick-flicks':
      if (k === 'contract') return { label: 'Squeeze', cue: 'Hard and fast', say: firstRep ? 'Quick squeezes. Follow the beep' : '' }
      return { label: 'Let go', cue: 'Fully relax', say: '' }
    case 'elevator': {
      const of = step.levels ? ` ${step.label.replace(/\D/g, '')} of ${step.levels}` : ''
      if (k === 'contract') return { label: 'A bit more', cue: `Step${of}`, say: 'Up' }
      if (k === 'hold') return { label: 'Hold', cue: `Step${of}`, say: '' }
      if (k === 'release') return { label: 'Ease down', cue: 'Slowly, one step', say: 'Down' }
      return { label: 'Rest', cue: 'Breathe and relax', say: 'Rest' }
    }
    case 'knack':
      if (k === 'rest') return { label: 'Relax', cue: 'Wait for "Lock"', say: 'Relax' }
      if (k === 'contract') return { label: 'Squeeze', cue: 'Hard', say: '' }
      if (k === 'hold') return { label: 'Lock!', cue: 'Hold it tight', say: 'Lock it' }
      return { label: 'Let go', cue: 'Breathe out slowly', say: 'Let go' }
    default:
      break
  }
  if (k === 'contract') return { label: 'Squeeze', cue: SQUEEZE_HINT[id] ?? 'Squeeze', say: 'Squeeze' }
  if (k === 'hold') return { label: 'Hold', cue: 'Keep breathing', say: 'Hold' }
  if (k === 'release') return { label: 'Let go', cue: 'Relax fully', say: 'Let go' }
  return { label: 'Rest', cue: 'Breathe', say: '' }
}

const NEUTRAL: Record<Kind, Parts> = {
  contract: { label: 'Tighten', cue: '', say: 'Tighten' },
  hold: { label: 'Hold', cue: '', say: 'Hold' },
  release: { label: 'Relax', cue: '', say: 'Relax' },
  rest: { label: 'Rest', cue: '', say: '' },
}

function toneOf(step: Step): Tone {
  if ((step.kind === 'contract' || step.kind === 'hold') && step.to > 0) return 'tight'
  if (step.kind === 'release') return 'loose'
  return 'rest'
}

export function instructionFor(step: Step, exerciseName: string, discreet: boolean, intro = ''): Instruction {
  if (step.label === 'Get ready')
    return discreet
      ? { label: 'Get ready', cue: 'Relax and breathe', tone: 'rest', say: 'Get ready' }
      : { label: exerciseName, cue: intro, tone: 'rest', say: intro ? `${exerciseName}. ${intro}` : exerciseName }
  // Guided reverse Kegel between sets.
  if (step.label === 'Drop & breathe')
    return { label: discreet ? 'Breathe in' : 'Let go', cue: discreet ? 'Slow breath in' : 'Breathe in, relax down there', tone: 'loose', say: discreet ? 'Breathe in' : 'Breathe in, and let it drop' }
  if (step.label === 'Soften') return { label: 'Breathe out', cue: 'Stay relaxed', tone: 'loose', say: 'Breathe out' }
  if (step.repIndex === -1 && step.kind === 'rest') return { label: 'Rest', cue: 'Next set soon', tone: 'rest', say: 'Rest' }

  const parts = discreet ? { ...NEUTRAL[step.kind], cue: step.breath === 'in' ? 'Breathe in' : step.breath === 'out' ? 'Breathe out' : 'Keep breathing' } : plain(step)
  return { label: parts.label, cue: parts.cue, tone: toneOf(step), say: parts.say ?? '' }
}

/** "Rep 3 of 8 · Set 1 of 2" for the current step, or null between reps. */
export function progressLabel(step: Step, repsPerSet: number, sets: number): string | null {
  if (step.repIndex < 0) return null
  return `Rep ${step.repIndex + 1} of ${repsPerSet}${sets > 1 ? ` · Set ${step.setIndex + 1} of ${sets}` : ''}`
}
