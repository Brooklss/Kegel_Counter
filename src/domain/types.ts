// Core domain types. Pure data — no React, no browser APIs — so the same
// definitions can be used by the app, the tests, and the Supabase seed script.

/** The four phases every exercise is built from. */
export type PhaseKind = 'contract' | 'hold' | 'release' | 'rest'

export type Breath = 'in' | 'out' | 'natural'

/** Distinct feedback patterns; each platform maps these to vibration/haptics/tones. */
export type CueKind = 'squeeze' | 'hold' | 'release' | 'rest' | 'lock' | 'done'

/** Every variable the progressive-overload engine is allowed to change. */
export interface TrainingParams {
  /** Seconds a slow hold / pyramid peak is held. */
  holdSeconds: number
  /** Release time as a multiple of hold time (never below 1: always release at least as long as you hold). */
  restRatio: number
  /** Repetitions per set of slow holds (and derived exercises). */
  reps: number
  /** Sets per exercise. */
  sets: number
  /** Quick flicks per set (pulses are derived from this). */
  flicks: number
  /** Number of graded levels in elevator work (3–5). */
  elevatorLevels: number
  /** How many sessions per day the program asks for. */
  sessionsPerDay: number
  /** The single long hold in the endurance ladder. */
  ladderSeconds: number
  /** Reverse-Kegel / pelvic-floor-drop repetitions. */
  relaxReps: number
}

export type ProgressionVar = keyof TrainingParams

/**
 * A number in exercise data. Either a literal, or an expression over the
 * current training params and (inside sequences) the current sequence value:
 *   value = base * mul * params[mulParam] + add, clamped to [min, max]
 * where base = seq ? sequenceValue : params[param] (or 1 when neither is set).
 */
export type Num =
  | number
  | {
      param?: ProgressionVar
      seq?: true
      mul?: number
      mulParam?: ProgressionVar
      add?: number
      min?: number
      max?: number
      round?: boolean
    }

export interface PhaseTemplate {
  kind: PhaseKind
  seconds: Num
  /** Target intensity at the END of the phase. 1 = full squeeze, 0 = relaxed, negative = gentle lengthening (reverse Kegel). */
  intensity: Num
  /** Large on-screen label. Supports {n} (1-based step in a sequence) and {N} (sequence length). */
  label?: string
  breath?: Breath
  cue?: 'lock'
}

export type Sequence =
  /** Hold times rise then fall (e.g. 3-5-7-10-7-5-3). The sequence value is the hold time in seconds. */
  | { kind: 'pyramid'; peak: Num; each: PhaseTemplate[] }
  /** Graded levels up then down. The sequence value is the level as a fraction (0.25, 0.5 …). */
  | { kind: 'elevator'; levels: Num; up: PhaseTemplate[]; down: PhaseTemplate[] }

export type ExerciseId =
  | 'slow-holds'
  | 'quick-flicks'
  | 'elevator'
  | 'pulses'
  | 'reverse-kegel'
  | 'breath-sync'
  | 'knack'
  | 'pyramid'
  | 'endurance-ladder'

export type ExerciseCategory = 'endurance' | 'speed' | 'control' | 'relaxation' | 'coordination'

export interface ExerciseDef {
  id: ExerciseId
  name: string
  /** One line for lists. */
  summary: string
  /** One short, plain sentence: shown big and spoken before the exercise starts. */
  say: string
  /** Step-by-step coaching. */
  howTo: string[]
  category: ExerciseCategory
  /** Phases of one repetition (after any sequence expansion). */
  rep: PhaseTemplate[]
  sequence?: Sequence
  reps: Num
  sets: Num
  /** Rest between sets, seconds. */
  setRest: Num
  /** What a completed rep counts as in stats. */
  counts: 'hold' | 'flick' | 'relax' | 'coordination'
}

export interface ProgramBlock {
  exercise: ExerciseId
  reps?: Num
  sets?: Num
  /** Scales every positive intensity (e.g. 0.5 for gentle recovery holds). */
  intensityScale?: number
}

export type ProgramId = 'beginner' | 'intermediate' | 'advanced' | 'mens-health' | 'relaxation' | (string & {})

export interface ProgramDef {
  id: ProgramId
  name: string
  tagline: string
  description: string
  base: TrainingParams
  /** Order in which variables are progressed (the engine rotates through it). */
  progression: ProgressionVar[]
  blocks: ProgramBlock[]
  custom?: boolean
  updatedAt?: string
}

// ── Compiled timeline ──────────────────────────────────────────────────────

export interface Step {
  kind: PhaseKind
  seconds: number
  /** Intensity at the start and end of the step (the orb interpolates between them). */
  from: number
  to: number
  label: string
  /** Secondary label, e.g. "Rep 3 of 8". */
  sub: string
  breath: Breath
  cue: CueKind
  blockIndex: number
  exerciseId: ExerciseId
  setIndex: number
  repIndex: number
  /** True for the final step of a repetition: finishing it completes the rep. */
  repEnd: boolean
  /** Counts toward time under tension. */
  tension: boolean
  /** For elevator: number of levels, so the UI can draw stepped fills. */
  levels?: number
}

export interface CompiledBlock {
  index: number
  exerciseId: ExerciseId
  name: string
  sets: number
  repsPerSet: number
  /** For slow holds / ladder / pyramid peak. */
  holdSeconds: number
  steps: Step[]
  seconds: number
}

export interface CompiledWorkout {
  blocks: CompiledBlock[]
  steps: Step[]
  totalSeconds: number
  tensionSeconds: number
  /** Quality contractions: holds, flicks, pulses and elevator climbs that start from rest (breathing and relaxation work excluded). */
  contractions: number
}

// ── Engine state & logs ────────────────────────────────────────────────────

/**
 * Post-session effort (a simple RPE scale):
 *   easy  → RPE ≤ 4, every rep clean with plenty left
 *   right → RPE 5–7, challenging but every rep clean
 *   hard  → RPE 8–9, finished but the last reps were shaky
 *   failed → fatigued: the muscles gave out or form broke down
 */
export type Rating = 'easy' | 'right' | 'hard' | 'failed'

export interface ProgramState {
  programId: ProgramId
  level: number
  /** Consecutive clean sessions since the last change. */
  goodStreak: number
  /** ISO time the user started this program (drives deload weeks). */
  startedAt: string
  lastProgressionAt?: string
  /** The engine's last decision. `recovery` marks the next session as a lighter, relaxation-heavy recovery session. */
  lastChange?: { at: string; kind: 'up' | 'down' | 'repeat' | 'switch'; variable?: ProgressionVar; recovery?: boolean }
  /** ISO times the user flagged discomfort. */
  discomfortAt: string[]
}

export interface SetLog {
  blockIndex: number
  exerciseId: ExerciseId
  setIndex: number
  targetReps: number
  completedReps: number
  targetHoldSeconds: number
  tensionSeconds: number
}

export interface SessionLog {
  id: string
  startedAt: string
  endedAt: string
  programId: ProgramId
  programName: string
  level: number
  deload: boolean
  completed: boolean
  rating?: Rating
  discomfort: boolean
  notes?: string
  durationSeconds: number
  tensionSeconds: number
  longestHoldSeconds: number
  flicks: number
  contractions: number
  sets: SetLog[]
  /** Free-play rhythm game sessions are logged with a score instead of a program. */
  kind?: 'workout' | 'rhythm'
  score?: number
  /** Logged manually without running the live timer. */
  manual?: boolean
  updatedAt: string
  syncedAt?: string
}

export interface BaselineTest {
  id: string
  takenAt: string
  longestHoldSeconds: number
  flicksIn10s: number
  updatedAt: string
  syncedAt?: string
}
