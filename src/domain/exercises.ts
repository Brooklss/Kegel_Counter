import type { ExerciseDef, ExerciseId } from './types'

// The exercise library, defined purely as data. The timeline compiler turns
// these templates + the user's current TrainingParams into timed steps.
// NOTE: this file must only `import type` (the seed script loads it in Node).

export const EXERCISES: ExerciseDef[] = [
  {
    id: 'slow-holds',
    name: 'Slow holds',
    summary: 'Squeeze, hold, then fully let go. Builds endurance.',
    category: 'endurance',
    counts: 'hold',
    howTo: [
      'Gently lift and squeeze as if stopping wind.',
      'Hold steadily while you keep breathing.',
      'Let go completely, and rest at least as long as you held.',
    ],
    rep: [
      { kind: 'contract', seconds: 1.5, intensity: 1, label: 'Squeeze' },
      { kind: 'hold', seconds: { param: 'holdSeconds' }, intensity: 1, label: 'Hold' },
      { kind: 'release', seconds: { param: 'holdSeconds', mulParam: 'restRatio', min: 3 }, intensity: 0, label: 'Release', breath: 'in' },
    ],
    reps: { param: 'reps' },
    sets: { param: 'sets' },
    setRest: 20,
  },
  {
    id: 'quick-flicks',
    name: 'Quick flicks',
    summary: 'One-second squeezes for fast-twitch reflexes.',
    category: 'speed',
    counts: 'flick',
    howTo: ['Squeeze quickly and strongly for one second.', 'Let go fully before the next one.', 'Keep your breathing relaxed throughout.'],
    rep: [
      { kind: 'contract', seconds: 1, intensity: 1, label: 'Flick' },
      { kind: 'release', seconds: 1.5, intensity: 0, label: 'Release' },
    ],
    reps: { param: 'flicks' },
    sets: { param: 'sets' },
    setRest: 15,
  },
  {
    id: 'elevator',
    name: 'Elevator',
    summary: 'Rise floor by floor, then come down with control.',
    category: 'control',
    counts: 'hold',
    howTo: [
      'Lift a little to the first floor and pause.',
      'Keep rising one floor at a time to a full squeeze.',
      'Lower slowly, floor by floor, until fully relaxed.',
    ],
    sequence: {
      kind: 'elevator',
      levels: { param: 'elevatorLevels' },
      up: [
        { kind: 'contract', seconds: 1.2, intensity: { seq: true }, label: 'Floor {n}' },
        { kind: 'hold', seconds: 1.5, intensity: { seq: true }, label: 'Floor {n}' },
      ],
      down: [{ kind: 'release', seconds: 1.5, intensity: { seq: true }, label: 'Lower' }],
    },
    rep: [{ kind: 'rest', seconds: 5, intensity: 0, label: 'Breathe', breath: 'natural' }],
    reps: { param: 'reps', mul: 0.34, min: 2, round: true },
    sets: 1,
    setRest: 15,
  },
  {
    id: 'pulses',
    name: 'Pulses',
    summary: 'Rhythmic light squeezes at a steady tempo.',
    category: 'speed',
    counts: 'flick',
    howTo: ['Follow the beat with short, light squeezes.', 'Release between each pulse.', 'Stay loose in your belly and glutes.'],
    rep: [
      { kind: 'contract', seconds: 0.5, intensity: 0.7, label: 'Pulse' },
      { kind: 'release', seconds: 0.6, intensity: 0, label: 'Pulse' },
    ],
    reps: { param: 'flicks', mul: 1.5, round: true },
    sets: 1,
    setRest: 10,
  },
  {
    id: 'reverse-kegel',
    name: 'Pelvic floor drop',
    summary: 'Gentle lengthening on the inhale. Relaxation is training too.',
    category: 'relaxation',
    counts: 'relax',
    howTo: [
      'Breathe in slowly through your belly.',
      'Let the pelvic floor soften and gently drop, like the start of a sigh.',
      'Never push or strain. Just allow.',
    ],
    rep: [
      { kind: 'release', seconds: 5, intensity: -0.6, label: 'Drop', breath: 'in' },
      { kind: 'release', seconds: 4, intensity: 0, label: 'Soften', breath: 'out' },
      { kind: 'rest', seconds: 2, intensity: 0, label: 'Breathe' },
    ],
    reps: { param: 'relaxReps' },
    sets: 1,
    setRest: 0,
  },
  {
    id: 'breath-sync',
    name: 'Breath sync',
    summary: 'Lift as you breathe out, let go as you breathe in.',
    category: 'coordination',
    counts: 'coordination',
    howTo: ['Exhale slowly and gently lift.', 'Inhale and let everything soften.', 'Follow the orb. Keep it smooth.'],
    rep: [
      { kind: 'contract', seconds: 4, intensity: 0.7, label: 'Exhale', breath: 'out' },
      { kind: 'release', seconds: 4, intensity: 0, label: 'Inhale', breath: 'in' },
    ],
    reps: { param: 'reps', min: 4 },
    sets: 1,
    setRest: 0,
  },
  {
    id: 'knack',
    name: 'The Knack',
    summary: 'Squeeze just before a cough or sneeze.',
    category: 'coordination',
    counts: 'hold',
    howTo: [
      'When the cue appears, squeeze first.',
      'Hold through the cough or sneeze.',
      'Release fully afterwards. Practise until it is automatic.',
    ],
    rep: [
      { kind: 'rest', seconds: 3, intensity: 0, label: 'Get ready' },
      { kind: 'contract', seconds: 0.8, intensity: 1, label: 'Squeeze' },
      { kind: 'hold', seconds: 1.5, intensity: 1, label: 'Cough', cue: 'cough' },
      { kind: 'release', seconds: 3, intensity: 0, label: 'Release' },
    ],
    reps: { param: 'reps', mul: 0.5, min: 3, round: true },
    sets: 1,
    setRest: 0,
  },
  {
    id: 'pyramid',
    name: 'Pyramid',
    summary: 'Hold times climb to a peak, then come back down.',
    category: 'endurance',
    counts: 'hold',
    howTo: ['Each hold is a little longer than the last.', 'After the peak, they get shorter again.', 'Release fully between every hold.'],
    sequence: {
      kind: 'pyramid',
      peak: { param: 'holdSeconds' },
      each: [
        { kind: 'contract', seconds: 1, intensity: 1, label: 'Squeeze' },
        { kind: 'hold', seconds: { seq: true }, intensity: 1, label: 'Hold' },
        { kind: 'release', seconds: { seq: true, mulParam: 'restRatio', min: 3 }, intensity: 0, label: 'Release', breath: 'in' },
      ],
    },
    rep: [],
    reps: 1,
    sets: { param: 'sets', max: 2 },
    setRest: 25,
  },
  {
    id: 'endurance-ladder',
    name: 'Endurance ladder',
    summary: 'One long, steady hold that grows over the weeks.',
    category: 'endurance',
    counts: 'hold',
    howTo: ['Lift to a comfortable, sustainable squeeze (not maximum).', 'Hold steady and keep breathing.', 'Release slowly and rest fully.'],
    rep: [
      { kind: 'contract', seconds: 2, intensity: 0.8, label: 'Squeeze' },
      { kind: 'hold', seconds: { param: 'ladderSeconds' }, intensity: 0.8, label: 'Long hold' },
      { kind: 'release', seconds: { param: 'ladderSeconds', min: 8 }, intensity: 0, label: 'Release', breath: 'in' },
    ],
    reps: 1,
    sets: { param: 'sets', max: 2 },
    setRest: 20,
  },
]

export const EXERCISE_BY_ID: Record<ExerciseId, ExerciseDef> = Object.fromEntries(EXERCISES.map((e) => [e.id, e])) as Record<
  ExerciseId,
  ExerciseDef
>
