import type { ProgressionVar } from '@/domain/types'

/**
 * Every threshold the training engine uses, in one place.
 * Change numbers here, not in engine code. Unit tests read these values too.
 */
export const TRAINING = {
  /** Consecutive "Easy" or "Just right" sessions needed before one variable increases. */
  goodSessionsToProgress: 2,

  /** Every Nth week of a program is a deload week. */
  deloadEveryNthWeek: 4,
  /** Fraction of normal volume during a deload week. */
  deloadVolumeFactor: 0.7,

  /** Discomfort flags within `discomfortWindowDays` that trigger the physio note + relaxation program. */
  discomfortWarningThreshold: 2,
  discomfortWindowDays: 7,
  /** Program users are switched to after repeated discomfort. */
  safetyProgramId: 'relaxation',

  /** Re-test the baseline every N days. */
  retestIntervalDays: 28,

  /** Highest level the baseline test may place someone at. */
  maxStartLevel: 10,
  /** Starting hold = this fraction of the longest comfortable baseline hold. */
  baselineHoldFactor: 0.6,
  /** Starting flicks per set = this fraction of flicks counted in 10 seconds. */
  baselineFlickFactor: 0.8,

  /** Size of one progression step for each variable (restRatio goes DOWN: less rest). */
  steps: {
    holdSeconds: 1,
    restRatio: -0.25,
    reps: 1,
    sets: 1,
    flicks: 2,
    elevatorLevels: 1,
    sessionsPerDay: 1,
    ladderSeconds: 2,
    relaxReps: 1,
  } satisfies Record<ProgressionVar, number>,

  /** Hard caps. The engine never progresses a variable outside these bounds. */
  caps: {
    holdSeconds: { min: 1, max: 12 },
    /** Release is always at least as long as the hold. */
    restRatio: { min: 1, max: 3 },
    reps: { min: 3, max: 12 },
    sets: { min: 1, max: 3 },
    flicks: { min: 3, max: 20 },
    elevatorLevels: { min: 3, max: 5 },
    sessionsPerDay: { min: 1, max: 3 },
    ladderSeconds: { min: 5, max: 15 },
    relaxReps: { min: 3, max: 10 },
  } satisfies Record<ProgressionVar, { min: number; max: number }>,

  /** Volume caps across a whole day (session volume × sessions per day). */
  daily: {
    maxContractions: 240,
    maxTensionSeconds: 15 * 60,
  },
  /** No single session may be longer than this. */
  maxSessionSeconds: 12 * 60,

  /** Streak freeze days available per calendar week (Mon–Sun). */
  freezeDaysPerWeek: 1,

  /** Lead-in before each exercise block, seconds. */
  getReadySeconds: 4,
} as const
