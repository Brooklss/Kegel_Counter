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
    summary: "Squeeze and hold for a few seconds. Makes erections firmer and last longer.",
    category: 'endurance',
    counts: 'hold',
    say: "Squeeze like you're stopping pee. Hold it. Then let go fully.",
    howTo: [
      "Squeeze the muscle you use to stop peeing. Your penis lifts a little.",
      "Hold the squeeze while the timer counts down. Keep breathing.",
      "Let go fully and rest. Keep your bum, legs and belly relaxed.",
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
    summary: "Fast, strong squeezes. Help you hold back when you're close to coming.",
    category: 'speed',
    counts: 'flick',
    say: "Quick, hard squeeze. Then let go. Follow the beeps.",
    howTo: [
      "Squeeze hard and fast, for one second.",
      "Let go fully before the next one.",
      "Keep breathing. Don't hold your breath.",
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
    summary: "Squeeze a little more step by step, then let go step by step. Teaches control.",
    category: 'control',
    counts: 'hold',
    say: "Squeeze a little more at each step. Then let go slowly, step by step.",
    howTo: [
      "Squeeze a little and hold it.",
      "Squeeze a bit more at each step, up to a full squeeze.",
      "Then let go slowly, step by step, until you're fully relaxed.",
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
    summary: "Light, quick squeezes to a beat. Builds stamina.",
    category: 'speed',
    counts: 'flick',
    say: "Small, quick squeezes to the beat. Keep them light.",
    howTo: [
      "Do small, light squeezes to the beat.",
      "Let go a little between each one.",
      "Keep your belly and bum relaxed.",
    ],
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
    summary: "Breathe in and let the muscles relax and drop. Stops tightness and helps you last longer.",
    category: 'relaxation',
    counts: 'relax',
    say: "Breathe in deep. Let everything down there relax and drop.",
    howTo: [
      "Breathe in slowly into your belly.",
      "Let the area behind your balls relax and drop, like when you start to pee.",
      "Don't push hard. Just let go.",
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
    summary: "Squeeze gently as you breathe out, let go as you breathe in. Calms arousal.",
    category: 'coordination',
    counts: 'coordination',
    say: "Breathe out and gently squeeze. Breathe in and let go.",
    howTo: [
      "Breathe out slowly and squeeze gently.",
      "Breathe in and let everything relax.",
      "Slow breathing like this helps you stay calm during sex.",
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
    summary: "A strong squeeze on cue. It's the move to hold back when you're close to coming.",
    category: 'coordination',
    counts: 'hold',
    say: "Stay relaxed. When you hear \"lock\", squeeze hard and hold. Then let go.",
    howTo: [
      "Stay relaxed and breathe while you wait.",
      "When it says Lock, squeeze hard and hold.",
      "Then let go and breathe out slowly.",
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
    summary: "Each hold gets a bit longer, then shorter again. Builds firmness.",
    category: 'endurance',
    counts: 'hold',
    say: "Squeeze and hold. Each hold gets a bit longer, then shorter.",
    howTo: [
      "Squeeze and hold. Each hold is a little longer than the last.",
      "After the longest one, the holds get shorter.",
      "Let go fully between holds.",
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
    summary: "One long, medium squeeze. Builds staying power.",
    category: 'endurance',
    counts: 'hold',
    say: "Squeeze at about three quarters of your strength. Hold it steady and keep breathing.",
    howTo: [
      "Squeeze at about three quarters of your full strength, not all out.",
      "Hold it steady and keep breathing.",
      "Let go slowly and rest.",
    ],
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
