import type { ProgramDef } from './types'

// Built-in programs. Every program includes relaxation work (pelvic floor drops):
// a strong floor is one that can also fully let go.
// NOTE: this file must only `import type` (the seed script loads it in Node).

export const PROGRAMS: ProgramDef[] = [
  {
    id: 'beginner',
    name: 'Foundations',
    tagline: 'Start here',
    description: 'Short holds, quick flicks and plenty of rest to learn the movement and build a habit.',
    base: { holdSeconds: 3, restRatio: 2, reps: 6, sets: 2, flicks: 5, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 6, relaxReps: 4 },
    progression: ['holdSeconds', 'reps', 'flicks', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [{ exercise: 'breath-sync', reps: 4 }, { exercise: 'slow-holds' }, { exercise: 'quick-flicks' }, { exercise: 'reverse-kegel' }],
  },
  {
    id: 'intermediate',
    name: 'Strength',
    tagline: 'Build on the basics',
    description: 'Longer holds, elevator control and the Knack for everyday confidence.',
    pro: true,
    base: { holdSeconds: 5, restRatio: 1.5, reps: 8, sets: 2, flicks: 8, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 8, relaxReps: 5 },
    progression: ['holdSeconds', 'reps', 'flicks', 'elevatorLevels', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 4 },
      { exercise: 'slow-holds' },
      { exercise: 'quick-flicks' },
      { exercise: 'elevator' },
      { exercise: 'knack' },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'advanced',
    name: 'Performance',
    tagline: 'For strong, consistent trainers',
    description: 'Pyramids, pulses and an endurance ladder, with enough relaxation to stay balanced.',
    pro: true,
    base: { holdSeconds: 7, restRatio: 1.25, reps: 8, sets: 2, flicks: 10, elevatorLevels: 4, sessionsPerDay: 2, ladderSeconds: 10, relaxReps: 5 },
    progression: ['holdSeconds', 'ladderSeconds', 'flicks', 'reps', 'elevatorLevels', 'restRatio', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 4 },
      { exercise: 'pyramid', sets: 1 },
      { exercise: 'quick-flicks' },
      { exercise: 'elevator' },
      { exercise: 'pulses' },
      { exercise: 'endurance-ladder', sets: 1 },
      { exercise: 'knack' },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'postpartum',
    name: 'Postpartum',
    tagline: 'A gentle return',
    description: 'Soft squeezes, long releases and lots of breathing. Progresses slowly. Check with your clinician first.',
    base: { holdSeconds: 2, restRatio: 2.5, reps: 4, sets: 1, flicks: 3, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 5, relaxReps: 5 },
    progression: ['reps', 'holdSeconds', 'restRatio', 'flicks', 'sets', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 6 },
      { exercise: 'reverse-kegel' },
      { exercise: 'slow-holds', intensityScale: 0.7 },
      { exercise: 'quick-flicks', intensityScale: 0.8 },
      { exercise: 'reverse-kegel', reps: 3 },
    ],
  },
  {
    id: 'mens-health',
    name: "Men's health",
    tagline: 'Control and endurance',
    description: 'Endurance holds, fast flicks, elevator control and the Knack, balanced with relaxation.',
    base: { holdSeconds: 4, restRatio: 1.75, reps: 8, sets: 2, flicks: 8, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 8, relaxReps: 4 },
    progression: ['holdSeconds', 'flicks', 'reps', 'elevatorLevels', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 4 },
      { exercise: 'slow-holds' },
      { exercise: 'quick-flicks' },
      { exercise: 'knack' },
      { exercise: 'elevator' },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'relaxation',
    name: 'Release',
    tagline: 'For tightness or discomfort',
    description: 'Mostly lengthening and breathing with only light, short squeezes. Progress adds relaxation, not strength.',
    base: { holdSeconds: 3, restRatio: 3, reps: 4, sets: 1, flicks: 3, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 5, relaxReps: 6 },
    progression: ['relaxReps', 'reps'],
    blocks: [
      { exercise: 'breath-sync', reps: 6, intensityScale: 0.5 },
      { exercise: 'reverse-kegel' },
      { exercise: 'slow-holds', reps: 3, intensityScale: 0.5 },
      { exercise: 'reverse-kegel' },
    ],
  },
]

export const PROGRAM_BY_ID: Record<string, ProgramDef> = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]))

export const RELAXATION_EXERCISES = new Set(['reverse-kegel'])

/** True if the program contains at least one relaxation block. */
export function hasRelaxation(program: Pick<ProgramDef, 'blocks'>): boolean {
  return program.blocks.some((b) => RELAXATION_EXERCISES.has(b.exercise))
}

/** Custom programs must include relaxation work too; append a drop block if missing. */
export function ensureRelaxation(program: ProgramDef): ProgramDef {
  return hasRelaxation(program) ? program : { ...program, blocks: [...program.blocks, { exercise: 'reverse-kegel' }] }
}
