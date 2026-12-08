import type { ProgramDef } from './types'

// Built-in programs, all aimed at men's erection quality, stamina and ejaculatory
// control. Every program includes reverse Kegels: a strong floor is one that can
// also fully let go (an over-tight floor is linked to pain and early ejaculation).
// NOTE: this file must only `import type` (the seed script loads it in Node).

export const PROGRAMS: ProgramDef[] = [
  {
    id: 'beginner',
    name: 'Foundations',
    tagline: 'Start here',
    description:
      'Learn to find and isolate the muscles at the base of the penis. 5-second rigidity holds, control flicks and reverse Kegels between sets, at about 30 contractions a session.',
    base: { holdSeconds: 5, restRatio: 1.5, reps: 6, sets: 2, flicks: 8, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 8, relaxReps: 4 },
    progression: ['holdSeconds', 'reps', 'flicks', 'holdSeconds', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [{ exercise: 'breath-sync', reps: 4 }, { exercise: 'slow-holds' }, { exercise: 'quick-flicks' }, { exercise: 'reverse-kegel' }],
  },
  {
    id: 'intermediate',
    name: 'Rigidity',
    tagline: 'Firmer, longer-lasting erections',
    description:
      'Long holds, a rigidity pyramid and graded elevator work to strengthen the muscles that trap blood in an erection, balanced with fast flicks and reverse Kegels.',
    base: { holdSeconds: 6, restRatio: 1.5, reps: 8, sets: 2, flicks: 8, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 10, relaxReps: 4 },
    progression: ['holdSeconds', 'reps', 'holdSeconds', 'flicks', 'elevatorLevels', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 4 },
      { exercise: 'slow-holds' },
      { exercise: 'pyramid', sets: 1 },
      { exercise: 'elevator' },
      { exercise: 'quick-flicks', sets: 1 },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'mens-health',
    name: 'Stamina & control',
    tagline: 'Last longer, finish when you choose',
    description:
      'Fast control flicks, the urge lock and breath control to master the ejaculatory reflex, with rigidity holds and plenty of reverse Kegels so the floor stays responsive, not tight.',
    base: { holdSeconds: 5, restRatio: 1.5, reps: 6, sets: 2, flicks: 10, elevatorLevels: 3, sessionsPerDay: 2, ladderSeconds: 8, relaxReps: 5 },
    progression: ['flicks', 'holdSeconds', 'reps', 'flicks', 'elevatorLevels', 'restRatio', 'sets', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 5 },
      { exercise: 'quick-flicks' },
      { exercise: 'slow-holds', sets: 1 },
      { exercise: 'knack' },
      { exercise: 'elevator' },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'advanced',
    name: 'Peak performance',
    tagline: 'Rigidity, stamina and control together',
    description:
      'Pyramids, a long stamina hold, stamina pulses, control flicks and the urge lock, for men who already train consistently. Stays inside 50 quality contractions a session.',
    base: { holdSeconds: 7, restRatio: 1.25, reps: 7, sets: 2, flicks: 8, elevatorLevels: 4, sessionsPerDay: 2, ladderSeconds: 12, relaxReps: 5 },
    progression: ['holdSeconds', 'ladderSeconds', 'flicks', 'reps', 'elevatorLevels', 'restRatio', 'sessionsPerDay'],
    blocks: [
      { exercise: 'breath-sync', reps: 4 },
      { exercise: 'pyramid', sets: 1 },
      { exercise: 'quick-flicks', sets: 1 },
      { exercise: 'elevator' },
      { exercise: 'pulses' },
      { exercise: 'endurance-ladder', sets: 1 },
      { exercise: 'knack' },
      { exercise: 'reverse-kegel' },
    ],
  },
  {
    id: 'relaxation',
    name: 'Reset',
    tagline: 'For tightness, pain or finishing too fast',
    description:
      'Mostly reverse Kegels and slow breathing with only light, short squeezes. An over-tight pelvic floor is a common cause of pelvic pain and early ejaculation. Progress adds relaxation, not strength.',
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
