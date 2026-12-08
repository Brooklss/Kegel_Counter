import type { ExerciseDef, ExerciseId } from './types'

// The exercise library, defined purely as data. The timeline compiler turns
// these templates + the user's current TrainingParams into timed steps.
//
// Focus: men's sexual function. The two muscles that matter most sit at the base
// of the penis: the bulbocavernosus (squeezes blood into the shaft, drives
// ejaculation) and the ischiocavernosus (compresses the veins that drain the
// erection, so it stays rigid). Slow holds train rigidity and endurance; fast
// flicks train the reflex you use to delay ejaculation; reverse Kegels keep the
// floor from getting tight and over-reactive.
// NOTE: this file must only `import type` (the seed script loads it in Node).

export const EXERCISES: ExerciseDef[] = [
  {
    id: 'slow-holds',
    name: 'Rigidity holds',
    summary: '5–10 second squeezes at the base of the penis. Builds erection firmness and endurance.',
    category: 'endurance',
    counts: 'hold',
    howTo: [
      'Squeeze as if stopping urine midstream: the base of the penis tightens and lifts and the testicles rise slightly.',
      'Hold that squeeze steadily for the full count while you keep breathing. This is the muscle that traps blood in an erection.',
      'Let go completely, and rest at least as long as you held. Keep your glutes, thighs and abs soft.',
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
    name: 'Control flicks',
    summary: 'Fast 1-second squeezes that train the reflex used to hold back ejaculation.',
    category: 'speed',
    counts: 'flick',
    howTo: [
      'Squeeze hard and fast for one second, as if cutting off urine flow instantly.',
      'Let go fully before the next one. The release is as important as the squeeze.',
      'Keep your breathing relaxed. Fast-twitch control is what lets you pull back when arousal spikes.',
    ],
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
    name: 'Arousal elevator',
    summary: 'Squeeze in graded steps, then lower with control. Teaches you to dial tension up and down.',
    category: 'control',
    counts: 'hold',
    howTo: [
      'Tighten a little at the base of the penis to the first floor and pause.',
      'Keep rising one floor at a time to a full squeeze.',
      'Lower slowly, floor by floor, until fully relaxed. This fine control helps you manage arousal during sex.',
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
    name: 'Stamina pulses',
    summary: 'Light rhythmic squeezes at a steady tempo. Builds stamina without fatigue.',
    category: 'speed',
    counts: 'flick',
    howTo: ['Follow the beat with short, light squeezes at the base of the penis.', 'Release between each pulse.', 'Stay loose in your belly and glutes. Rhythm over force.'],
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
    name: 'Reverse Kegel',
    summary: 'Let the floor lengthen and drop on the inhale. Prevents tightness and supports ejaculatory control.',
    category: 'relaxation',
    counts: 'relax',
    howTo: [
      'Breathe in slowly and deeply through your belly.',
      'Let the area between your scrotum and anus soften and gently drop, like the start of urinating.',
      'Never push or strain. A relaxed floor recovers faster and is less likely to trigger early ejaculation.',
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
    name: 'Breath control',
    summary: 'Lift as you breathe out, drop as you breathe in. The base of arousal control.',
    category: 'coordination',
    counts: 'coordination',
    howTo: [
      'Exhale slowly and gently lift at the base of the penis.',
      'Inhale and let everything soften and drop.',
      'Slow belly breathing calms arousal. Practise it here so it is automatic in bed.',
    ],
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
    name: 'Urge lock',
    summary: 'A strong squeeze and hold on cue: the move you use to pull back near the point of no return.',
    category: 'coordination',
    counts: 'hold',
    howTo: [
      'Breathe and stay loose while the cue builds.',
      'On "Lock", squeeze hard and hold. During sex this is done when arousal climbs too fast.',
      'Then release fully and breathe out slowly. Practise until it is automatic.',
    ],
    rep: [
      { kind: 'rest', seconds: 3, intensity: 0, label: 'Build' },
      { kind: 'contract', seconds: 0.8, intensity: 1, label: 'Squeeze' },
      { kind: 'hold', seconds: 3, intensity: 1, label: 'Lock', cue: 'lock' },
      { kind: 'release', seconds: 4, intensity: 0, label: 'Release', breath: 'out' },
    ],
    reps: { param: 'reps', mul: 0.5, min: 3, round: true },
    sets: 1,
    setRest: 0,
  },
  {
    id: 'pyramid',
    name: 'Rigidity pyramid',
    summary: 'Hold times climb to a peak, then come back down. Builds firmness under fatigue.',
    category: 'endurance',
    counts: 'hold',
    howTo: [
      'Each squeeze at the base of the penis is held a little longer than the last.',
      'After the peak, the holds get shorter again.',
      'Release fully between every hold.',
    ],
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
    name: 'Stamina hold',
    summary: 'One long, steady sub-maximal hold that grows over the weeks. Builds staying power.',
    category: 'endurance',
    counts: 'hold',
    howTo: ['Squeeze to about 70–80%, a level you could hold for a while, not maximum.', 'Hold steady and keep breathing.', 'Release slowly and rest fully.'],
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
