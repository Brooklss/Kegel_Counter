import type { ProgressionVar } from '@/domain/types'

/**
 * Every threshold the training engine uses, in one place.
 * Change numbers here, not in engine code. Unit tests read these values too.
 *
 * The model: each session is prescribed from the LAST completed session.
 *   • All prescribed reps completed, no discomfort, effort easy or solid → step up one variable
 *     (hold time, reps, flicks or sets, in the program's rotation).
 *   • Partial session, or effort rated hard → hold steady (repeat the same prescription).
 *   • Fatigue or discomfort reported → step back one level, and the next session is a
 *     lighter recovery session with extra reverse Kegels.
 * Volume stays in a sustainable band of roughly 30–50 quality contractions per session.
 */
export const TRAINING = {
  /** Clean sessions needed before one variable increases. 1 = progress from the last session. */
  goodSessionsToProgress: 1,

  /** Every Nth week of a program is a deload week. */
  deloadEveryNthWeek: 4,
  /** Fraction of normal volume during a deload week or a recovery session. */
  deloadVolumeFactor: 0.7,
  /** Extra reverse-Kegel breaths in a recovery session (after fatigue or discomfort). */
  recoveryExtraRelaxReps: 2,

  /** Discomfort flags within `discomfortWindowDays` that trigger the clinician note + Reset program. */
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
    flicks: 1,
    elevatorLevels: 1,
    sessionsPerDay: 1,
    ladderSeconds: 2,
    relaxReps: 1,
  } satisfies Record<ProgressionVar, number>,

  /** Hard caps. The engine never progresses a variable outside these bounds. */
  caps: {
    /** Slow rigidity holds: 5–10 s is the working range (2 s allowed for gentle recovery work). */
    holdSeconds: { min: 2, max: 10 },
    /** Release is always at least as long as the hold. */
    restRatio: { min: 1, max: 3 },
    reps: { min: 3, max: 12 },
    sets: { min: 1, max: 3 },
    flicks: { min: 3, max: 15 },
    elevatorLevels: { min: 3, max: 5 },
    sessionsPerDay: { min: 1, max: 3 },
    /** The single long stamina hold. */
    ladderSeconds: { min: 5, max: 20 },
    relaxReps: { min: 3, max: 10 },
  } satisfies Record<ProgressionVar, { min: number; max: number }>,

  /** Per-session volume. Programs start near `targetContractions` and can never exceed `maxContractions`. */
  session: {
    targetContractions: 30,
    maxContractions: 50,
  },

  /** Volume caps across a whole day (session volume × sessions per day). */
  daily: {
    maxContractions: 150,
    maxTensionSeconds: 15 * 60,
  },
  /** No single session may be longer than this. */
  maxSessionSeconds: 12 * 60,

  /** Rest between sets at least this long becomes a guided reverse-Kegel break. */
  relaxBetweenSetsMinSeconds: 10,

  /** Streak freeze days available per calendar week (Mon–Sun). */
  freezeDaysPerWeek: 1,

  /** Lead-in before each exercise block, seconds (long enough for the voice guide to explain it). */
  getReadySeconds: 8,

  /** Share of planned reps that must actually be done for a session to count as complete. */
  completeAtRepShare: 0.8,
  /** Below this share of planned reps a live session isn't saved at all: no XP, no streak. */
  countAtRepShare: 0.3,
} as const
