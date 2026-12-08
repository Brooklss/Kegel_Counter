import { TRAINING } from '@/config/training'
import { weekKey } from './stats'
import { compileWorkout } from './timeline'
import type { CompiledWorkout, ProgramDef, ProgramId, ProgramState, ProgressionVar, Rating, SessionLog, TrainingParams } from './types'

// ─────────────────────────────────────────────────────────────────────────────
// Progressive overload engine.
//
// A "level" is the number of single-variable progression steps applied to a
// program's base params. Params for a level are derived by replaying those
// steps through the program's rotation order, skipping any variable that would
// break a hard cap (per-variable bounds, daily volume, session length). So:
//   • going up one level changes exactly one variable by one small step,
//   • going down one level exactly undoes the most recent step,
//   • the level number alone fully describes the workout (easy to sync & plot).
// ─────────────────────────────────────────────────────────────────────────────

const DAY = 86_400_000
const round2 = (x: number) => Math.round(x * 100) / 100

export function withinCaps(program: Pick<ProgramDef, 'blocks'>, params: TrainingParams): boolean {
  for (const k of Object.keys(TRAINING.caps) as ProgressionVar[]) {
    const c = TRAINING.caps[k]
    if (params[k] < c.min - 1e-9 || params[k] > c.max + 1e-9) return false
  }
  const w = compileWorkout(program, params)
  return (
    w.totalSeconds <= TRAINING.maxSessionSeconds &&
    w.contractions <= TRAINING.session.maxContractions &&
    w.contractions * params.sessionsPerDay <= TRAINING.daily.maxContractions &&
    w.tensionSeconds * params.sessionsPerDay <= TRAINING.daily.maxTensionSeconds
  )
}

interface Replay {
  params: TrainingParams
  history: ProgressionVar[]
}

const replayCache = new WeakMap<object, Replay[]>()

/** All reachable levels for a program (index = level). Cached per program object. */
function replayAll(program: ProgramDef): Replay[] {
  const cached = replayCache.get(program)
  if (cached) return cached
  const order = program.progression
  const levels: Replay[] = [{ params: { ...program.base }, history: [] }]
  let params = { ...program.base }
  let ptr = 0
  for (let guard = 0; guard < 500 && order.length > 0; guard++) {
    let accepted = false
    for (let k = 0; k < order.length; k++) {
      const v = order[(ptr + k) % order.length]
      const candidate = { ...params, [v]: round2(params[v] + TRAINING.steps[v]) }
      if (!withinCaps(program, candidate)) continue
      params = candidate
      ptr = (ptr + k + 1) % order.length
      levels.push({ params, history: [...levels[levels.length - 1].history, v] })
      accepted = true
      break
    }
    if (!accepted) break
  }
  replayCache.set(program, levels)
  return levels
}

export function maxLevel(program: ProgramDef): number {
  return replayAll(program).length - 1
}

export function paramsForLevel(program: ProgramDef, level: number): TrainingParams {
  const all = replayAll(program)
  return { ...all[Math.max(0, Math.min(level, all.length - 1))].params }
}

/** The variable that changed going from `level - 1` to `level`. */
export function variableAtLevel(program: ProgramDef, level: number): ProgressionVar | undefined {
  if (level <= 0) return undefined
  return replayAll(program)[Math.min(level, maxLevel(program))]?.history[level - 1]
}

/** What the next level-up will change, or null if the program is maxed out. */
export function nextStep(program: ProgramDef, level: number): { variable: ProgressionVar; from: number; to: number } | null {
  if (level >= maxLevel(program)) return null
  const variable = variableAtLevel(program, level + 1)!
  return { variable, from: paramsForLevel(program, level)[variable], to: paramsForLevel(program, level + 1)[variable] }
}

// ── Deload ─────────────────────────────────────────────────────────────────

function localDayIndex(d: Date): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / DAY)
}

/** 0-based week number since the program started. */
export function programWeek(startedAt: string, now: Date): number {
  return Math.max(0, Math.floor((localDayIndex(now) - localDayIndex(new Date(startedAt))) / 7))
}

/** Every Nth week (4th by default) is a deload week. */
export function isDeloadWeek(startedAt: string, now: Date): boolean {
  const n = TRAINING.deloadEveryNthWeek
  return programWeek(startedAt, now) % n === n - 1
}

/**
 * Checks whether a deload is due right now.
 * When `sessions` is provided, counts actual active training weeks since `startedAt`
 * (so missed weeks don't force a deload on a user's first week back).
 * Falls back to calendar-week `isDeloadWeek` when `sessions` is omitted.
 */
export function isDeloadDue(startedAt: string, now: Date, sessions?: SessionLog[]): boolean {
  if (!sessions) return isDeloadWeek(startedAt, now)
  const n = TRAINING.deloadEveryNthWeek
  const startDay = localDayIndex(new Date(startedAt))
  const curWk = weekKey(now)
  const workoutsSinceStart = sessions.filter((s) => (s.kind ?? 'workout') === 'workout' && localDayIndex(new Date(s.startedAt)) >= startDay)
  if (workoutsSinceStart.length === 0) return false

  const priorWeeks = new Set<string>()
  let latestMs = 0
  for (const s of workoutsSinceStart) {
    const d = new Date(s.startedAt)
    if (d.getTime() > latestMs) latestMs = d.getTime()
    const wk = weekKey(d)
    if (wk < curWk) priorWeeks.add(wk)
  }

  // If the user hasn't trained in 14+ days, they are already rested—don't force a comeback deload.
  if (now.getTime() - latestMs >= 14 * DAY) return false
  return priorWeeks.size > 0 && priorWeeks.size % (n - 1) === 0
}

/** ~70% volume: fewer reps and flicks; hold times and relaxation stay the same. */
export function applyDeload(params: TrainingParams): TrainingParams {
  const f = TRAINING.deloadVolumeFactor
  return {
    ...params,
    reps: Math.max(TRAINING.caps.reps.min, Math.round(params.reps * f)),
    flicks: Math.max(TRAINING.caps.flicks.min, Math.round(params.flicks * f)),
    ladderSeconds: Math.max(TRAINING.caps.ladderSeconds.min, Math.round(params.ladderSeconds * f)),
  }
}

// ── Planning ───────────────────────────────────────────────────────────────

export interface SessionPlan {
  program: ProgramDef
  level: number
  params: TrainingParams
  /** Lighter session: a deload week, or a recovery session after fatigue/discomfort. */
  deload: boolean
  /** This session is a recovery session (last session reported fatigue or discomfort). */
  recovery: boolean
  workout: CompiledWorkout
  maxed: boolean
}

export function planSession(program: ProgramDef, state: ProgramState, now: Date = new Date(), sessions?: SessionLog[]): SessionPlan {
  const level = Math.min(state.level, maxLevel(program))
  const recovery = state.lastChange?.recovery === true
  const deload = recovery || isDeloadDue(state.startedAt, now, sessions)
  const base = paramsForLevel(program, level)
  let params = deload ? applyDeload(base) : base
  if (recovery) params = { ...params, relaxReps: Math.min(TRAINING.caps.relaxReps.max, params.relaxReps + TRAINING.recoveryExtraRelaxReps) }
  return { program, level, params, deload, recovery, workout: compileWorkout(program, params), maxed: level >= maxLevel(program) }
}

export function newProgramState(programId: ProgramId, at: string, level = 0, discomfortAt: string[] = []): ProgramState {
  return { programId, level, goodStreak: 0, startedAt: at, discomfortAt }
}

// ── Rating → next level ────────────────────────────────────────────────────

export type ChangeKind = 'up' | 'down' | 'repeat' | 'partial' | 'counting' | 'deload' | 'maxed' | 'none'

export interface RatingOutcome {
  change: ChangeKind
  variable?: ProgressionVar
  /** Repeated discomfort: show the physiotherapist note. */
  suggestPhysio: boolean
  /** Program the user should be moved to (safety), if any. */
  switchTo?: ProgramId
  /** Next session is a lighter recovery session with extra reverse Kegels. */
  recovery?: boolean
}

export interface RatingInput {
  rating: Rating
  discomfort: boolean
  /** Every prescribed rep was completed (the session was not ended early). Defaults to true. */
  completed?: boolean
  /** ISO time of the session. */
  at: string
  /** Automatic progression. When false, the level never changes automatically. Safety rules still apply. */
  adaptive: boolean
  /** Optional session history so deload checks use active training weeks. */
  sessions?: SessionLog[]
}

export function recentDiscomfort(discomfortAt: string[], at: string): number {
  const end = new Date(at).getTime()
  const start = end - TRAINING.discomfortWindowDays * DAY
  return discomfortAt.filter((t) => {
    const x = new Date(t).getTime()
    return x > start && x <= end
  }).length
}

export function applyRating(program: ProgramDef, state: ProgramState, input: RatingInput): { state: ProgramState; outcome: RatingOutcome } {
  const s: ProgramState = { ...state, discomfortAt: [...state.discomfortAt] }
  const outcome: RatingOutcome = { change: 'none', suggestPhysio: false }

  if (input.discomfort) {
    s.discomfortAt = [...s.discomfortAt, input.at].slice(-20)
    if (recentDiscomfort(s.discomfortAt, input.at) >= TRAINING.discomfortWarningThreshold) {
      outcome.suggestPhysio = true
      if (s.programId !== TRAINING.safetyProgramId) outcome.switchTo = TRAINING.safetyProgramId
    }
  }

  if (!input.adaptive) return { state: s, outcome }

  const top = maxLevel(program)
  // Fatigue or discomfort: step back one level and make the next session a recovery session.
  if (input.discomfort || input.rating === 'failed') {
    const prevLevel = Math.min(s.level, top)
    s.goodStreak = 0
    outcome.recovery = true
    if (prevLevel > 0) {
      outcome.variable = variableAtLevel(program, prevLevel)
      s.level = prevLevel - 1
      outcome.change = 'down'
      s.lastChange = { at: input.at, kind: 'down', variable: outcome.variable, recovery: true }
    } else {
      s.level = 0
      outcome.change = 'repeat'
      s.lastChange = { at: input.at, kind: 'repeat', recovery: true }
    }
    return { state: s, outcome }
  }

  // Partial session: hold steady until every prescribed rep is done cleanly.
  if (input.completed === false) {
    s.goodStreak = 0
    outcome.change = 'partial'
    s.lastChange = { at: input.at, kind: 'repeat' }
    return { state: s, outcome }
  }

  // Completed, but at a high effort: consolidate at this level.
  if (input.rating === 'hard') {
    s.goodStreak = 0
    outcome.change = 'repeat'
    s.lastChange = { at: input.at, kind: 'repeat' }
    return { state: s, outcome }
  }

  // Completed cleanly, effort easy or solid.
  const need = TRAINING.goodSessionsToProgress
  if (s.lastChange?.recovery) {
    // A clean recovery session clears the recovery flag; progression resumes next time.
    s.goodStreak = 0
    outcome.change = 'repeat'
    s.lastChange = { at: input.at, kind: 'repeat' }
    return { state: s, outcome }
  }
  if (isDeloadDue(s.startedAt, new Date(input.at), input.sessions)) {
    // No progression during a deload week; keep momentum so the first good session after it can progress.
    s.goodStreak = Math.min(s.goodStreak + 1, need - 1)
    outcome.change = 'deload'
    s.lastChange = { at: input.at, kind: 'repeat' }
    return { state: s, outcome }
  }
  s.goodStreak += 1
  if (s.goodStreak < need) {
    outcome.change = 'counting'
    return { state: s, outcome }
  }
  s.goodStreak = 0
  if (s.level >= top) {
    outcome.change = 'maxed'
    return { state: s, outcome }
  }
  s.level = Math.min(s.level, top) + 1
  outcome.change = 'up'
  outcome.variable = variableAtLevel(program, s.level)
  s.lastProgressionAt = input.at
  s.lastChange = { at: input.at, kind: 'up', variable: outcome.variable }
  return { state: s, outcome }
}

// ── Baseline → starting level ──────────────────────────────────────────────

const HOLD_EXERCISES = new Set(['slow-holds', 'pyramid', 'endurance-ladder', 'knack', 'elevator'])
const FLICK_EXERCISES = new Set(['quick-flicks', 'pulses'])

export function startingLevel(program: ProgramDef, baseline: { longestHoldSeconds: number; flicksIn10s: number }): number {
  const holdTarget = Math.max(program.base.holdSeconds, baseline.longestHoldSeconds * TRAINING.baselineHoldFactor)
  const flickTarget = Math.max(program.base.flicks, baseline.flicksIn10s * TRAINING.baselineFlickFactor)
  const usesHold = program.blocks.some((b) => HOLD_EXERCISES.has(b.exercise))
  const usesFlick = program.blocks.some((b) => FLICK_EXERCISES.has(b.exercise))
  const limit = Math.min(TRAINING.maxStartLevel, maxLevel(program))
  let best = 0
  for (let L = 1; L <= limit; L++) {
    const p = paramsForLevel(program, L)
    const holdOk = !usesHold || p.holdSeconds <= holdTarget
    const flickOk = !usesFlick || p.flicks <= flickTarget
    if (holdOk && flickOk) best = L
    else break
  }
  return best
}

/** Has the baseline re-test come due? */
export function retestDue(lastTakenAt: string | undefined, now: Date = new Date()): boolean {
  if (!lastTakenAt) return true
  return now.getTime() - new Date(lastTakenAt).getTime() >= TRAINING.retestIntervalDays * DAY
}

// ── Presentation helpers ───────────────────────────────────────────────────

export const VARIABLE_LABEL: Record<ProgressionVar, string> = {
  holdSeconds: 'Rigidity hold time',
  restRatio: 'Rest between holds',
  reps: 'Holds per set',
  sets: 'Sets',
  flicks: 'Control flicks',
  elevatorLevels: 'Elevator floors',
  sessionsPerDay: 'Sessions per day',
  ladderSeconds: 'Stamina hold',
  relaxReps: 'Reverse Kegels',
}

export function formatVariable(v: ProgressionVar, value: number): string {
  switch (v) {
    case 'holdSeconds':
    case 'ladderSeconds':
      return `${value}s`
    case 'restRatio':
      return `${value}× hold`
    default:
      return String(value)
  }
}

export const RATING_LABEL: Record<Rating, string> = {
  easy: 'Easy',
  right: 'Normal',
  hard: 'Hard',
  failed: 'Fatigued',
}

export interface LevelAssessment {
  count: number
  latest?: Rating
  counts: Record<Rating, number>
  summary: string
}

/** Summarises how the user's sessions at `programId` + `level` felt for progressive overload. */
export function levelAssessment(sessions: SessionLog[], programId: ProgramId, level: number): LevelAssessment {
  const counts: Record<Rating, number> = { easy: 0, right: 0, hard: 0, failed: 0 }
  const atLevel = sessions
    .filter((s) => (s.kind ?? 'workout') === 'workout' && s.programId === programId && s.level === level && s.rating)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  for (const s of atLevel) counts[s.rating!] += 1
  const latest = atLevel[0]?.rating
  if (atLevel.length === 0) {
    return { count: 0, counts, summary: 'New level — finish a session to see if it feels Easy, Normal, or Hard.' }
  }
  const latestLabel = RATING_LABEL[latest!]
  const summary =
    latest === 'easy' || latest === 'right'
      ? `Last session at this level felt ${latestLabel} — ready to step up on a clean completion.`
      : latest === 'hard'
        ? `Last session at this level felt Hard — repeating until every rep is clean.`
        : `Last session at this level felt Fatigued — easing into recovery.`
  return { count: atLevel.length, latest, counts, summary }
}

export function describeChange(outcome: RatingOutcome): string {
  const name = outcome.variable ? VARIABLE_LABEL[outcome.variable].toLowerCase() : 'one variable'
  switch (outcome.change) {
    case 'up':
      return `Every rep clean. Next session steps up: ${name}.`
    case 'down':
      return `We'll ease back one level (${name}) and make the next session a lighter recovery session with extra reverse Kegels.`
    case 'repeat':
      return outcome.recovery
        ? 'Next session is a lighter recovery session with extra reverse Kegels.'
        : 'Same prescription next time, so this level feels Normal before stepping up.'
    case 'partial':
      return "Partial session saved. We'll hold this level until you complete every rep."
    case 'counting':
      return 'One more clean session and you level up.'
    case 'deload':
      return 'Deload week: lighter sessions help you recover and come back stronger.'
    case 'maxed':
      return "You've reached the top of this program. Consider moving up a program."
    default:
      return 'Session saved.'
  }
}
