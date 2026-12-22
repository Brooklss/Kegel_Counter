import { TRAINING } from '@/config/training'
import { newlyEarned } from '@/domain/achievements'
import { applyRating, maxLevel, newProgramState, planSession, startingLevel, type RatingOutcome } from '@/domain/engine'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import { xpLedger } from '@/domain/game'
import { ensureRelaxation, PROGRAMS, PROGRAM_BY_ID } from '@/domain/programs'
import { defaultPractice, practiceXp } from '@/domain/practice'
import { defaultRecovery, recoveryXp } from '@/domain/recovery'
import type { BaselineTest, ProgramDef, ProgramId, Rating, SessionLog, SetLog } from '@/domain/types'
import { store, uid, type AppState, type Settings } from './store'

const nowIso = () => new Date().toISOString()

// ── Programs ───────────────────────────────────────────────────────────────

export function allPrograms(s: AppState = store.get()): ProgramDef[] {
  return [...PROGRAMS, ...s.customPrograms]
}

export function getProgram(id: ProgramId, s: AppState = store.get()): ProgramDef {
  return PROGRAM_BY_ID[id] ?? s.customPrograms.find((p) => p.id === id) ?? PROGRAM_BY_ID.beginner
}

export function currentPlan(s: AppState = store.get(), now = new Date()) {
  return planSession(getProgram(s.program.programId, s), s.program, now, s.sessions)
}

export function switchProgram(programId: ProgramId, level = 0) {
  store.set((s) => ({
    ...s,
    program: { ...newProgramState(programId, nowIso(), level, s.program.discomfortAt), lastChange: { at: nowIso(), kind: 'switch' } },
  }))
}

/** Manual level control (when automatic progression is off, or to override the engine). */
export function setLevel(level: number) {
  store.set((s) => {
    const top = maxLevel(getProgram(s.program.programId, s))
    return { ...s, program: { ...s.program, level: Math.max(0, Math.min(top, level)), goodStreak: 0 } }
  })
}

export function saveCustomProgram(p: ProgramDef) {
  const at = nowIso()
  const program = ensureRelaxation({ ...p, custom: true, updatedAt: at })
  store.set((s) => ({
    ...s,
    customPrograms: [...s.customPrograms.filter((x) => x.id !== program.id), program],
    deletedProgramIds: (s.deletedProgramIds ?? []).filter((x) => x !== program.id),
  }))
  return program
}

export function deleteCustomProgram(id: string) {
  store.set((s) => ({
    ...s,
    customPrograms: s.customPrograms.filter((p) => p.id !== id),
    deletedProgramIds: [...new Set([...(s.deletedProgramIds ?? []), id])],
    program: s.program.programId === id ? newProgramState('beginner', nowIso(), 0, s.program.discomfortAt) : s.program,
  }))
}

// ── Onboarding & settings ──────────────────────────────────────────────────

export function completeOnboarding(opts: { programId: ProgramId; baseline?: { longestHoldSeconds: number; flicksIn10s: number } }) {
  const at = nowIso()
  store.set((s) => {
    let baselines = s.baselines
    let level = 0
    if (opts.baseline) {
      baselines = [...baselines, { id: uid(), takenAt: at, ...opts.baseline, updatedAt: at }]
      level = startingLevel(getProgram(opts.programId, s), opts.baseline)
    }
    return {
      ...s,
      onboarded: true,
      disclaimerAcceptedAt: s.disclaimerAcceptedAt ?? at,
      baselines,
      program: newProgramState(opts.programId, at, level),
    }
  })
  checkAchievements()
}

export function acceptDisclaimer() {
  store.set((s) => ({ ...s, disclaimerAcceptedAt: nowIso() }))
}

export function updateSettings(patch: Partial<Settings>) {
  store.set((s) => ({ ...s, settings: { ...s.settings, ...patch }, settingsUpdatedAt: nowIso() }))
}

// ── Sessions ───────────────────────────────────────────────────────────────

export function saveSession(log: SessionLog): string[] {
  store.set((s) => ({
    ...s,
    sessions: [...s.sessions.filter((x) => x.id !== log.id), log],
    deletedSessionIds: (s.deletedSessionIds ?? []).filter((x) => x !== log.id),
  }))
  return checkAchievements()
}

export interface RateResult {
  outcome: RatingOutcome
  switchedTo?: ProgramDef
  newAchievements: string[]
}

/** Apply the post-session rating to the engine and the session log. */
export function rateSession(sessionId: string, rating: Rating, discomfort: boolean, notes?: string): RateResult {
  const s = store.get()
  const session = s.sessions.find((x) => x.id === sessionId)
  const program = getProgram(s.program.programId, s)
  const at = session?.startedAt ?? nowIso()
  // Rhythm-only or foreign-program sessions do not move the engine.
  const sameProgram = !session || session.programId === s.program.programId
  const { state: nextProgram, outcome } = applyRating(program, s.program, {
    rating,
    discomfort,
    completed: session?.completed ?? true,
    at,
    adaptive: s.settings.autoProgress && sameProgram,
    sessions: s.sessions,
  })
  let switchedTo: ProgramDef | undefined
  store.set((st) => {
    let programState = nextProgram
    if (outcome.switchTo) {
      switchedTo = getProgram(outcome.switchTo, st)
      programState = { ...newProgramState(outcome.switchTo, nowIso(), 0, nextProgram.discomfortAt), lastChange: { at: nowIso(), kind: 'switch' } }
    }
    return {
      ...st,
      program: programState,
      sessions: st.sessions.map((x) => (x.id === sessionId ? { ...x, rating, discomfort, notes: notes || undefined, updatedAt: nowIso() } : x)),
      safetyNoticeAt: outcome.suggestPhysio ? nowIso() : st.safetyNoticeAt,
    }
  })
  return { outcome, switchedTo, newAchievements: checkAchievements() }
}

export function updateSession(id: string, patch: { rating?: Rating; discomfort?: boolean; notes?: string }) {
  store.set((s) => ({
    ...s,
    sessions: s.sessions.map((x) =>
      x.id === id
        ? {
            ...x,
            rating: patch.rating ?? x.rating,
            discomfort: patch.discomfort ?? x.discomfort,
            notes: patch.notes !== undefined ? patch.notes.trim() || undefined : x.notes,
            updatedAt: nowIso(),
          }
        : x,
    ),
  }))
}

export function logManualSession(opts: { rating: Rating; discomfort: boolean; notes?: string; at?: string }): { id: string; rate: RateResult } {
  const s = store.get()
  const plan = currentPlan(s)
  const endedAt = opts.at ?? nowIso()
  const durationSeconds = Math.round(plan.workout.totalSeconds)
  const startedAt = new Date(new Date(endedAt).getTime() - durationSeconds * 1000).toISOString()
  let flicks = 0
  let longestHoldSeconds = 0
  const sets: SetLog[] = []
  for (const b of plan.workout.blocks) {
    longestHoldSeconds = Math.max(longestHoldSeconds, b.holdSeconds)
    const isFlick = EXERCISE_BY_ID[b.exerciseId].counts === 'flick'
    for (let setIndex = 0; setIndex < b.sets; setIndex++) {
      if (isFlick) flicks += b.repsPerSet
      const setSteps = b.steps.filter((st) => st.setIndex === setIndex && st.tension)
      const tensionSeconds = Math.round(setSteps.reduce((a, st) => a + st.seconds, 0) * 10) / 10
      sets.push({
        blockIndex: b.index,
        exerciseId: b.exerciseId,
        setIndex,
        targetReps: b.repsPerSet,
        completedReps: b.repsPerSet,
        targetHoldSeconds: b.holdSeconds,
        tensionSeconds,
      })
    }
  }
  const id = uid()
  saveSession({
    id,
    kind: 'workout',
    manual: true,
    startedAt,
    endedAt,
    programId: plan.program.id,
    programName: plan.program.name,
    level: plan.level,
    deload: plan.deload,
    completed: true,
    discomfort: opts.discomfort,
    notes: opts.notes?.trim() || undefined,
    durationSeconds,
    tensionSeconds: plan.workout.tensionSeconds,
    longestHoldSeconds,
    flicks,
    contractions: plan.workout.contractions,
    sets,
    updatedAt: endedAt,
  })
  const rate = rateSession(id, opts.rating, opts.discomfort, opts.notes?.trim() || undefined)
  return { id, rate }
}

export function deleteSession(id: string) {
  store.set((s) => ({
    ...s,
    sessions: s.sessions.filter((x) => x.id !== id),
    deletedSessionIds: [...new Set([...(s.deletedSessionIds ?? []), id])],
  }))
}

export function dismissSafetyNotice() {
  store.set((s) => ({ ...s, safetyDismissedAt: nowIso() }))
}

export function safetyNoticeActive(s: AppState = store.get()): boolean {
  return !!s.safetyNoticeAt && (!s.safetyDismissedAt || s.safetyDismissedAt < s.safetyNoticeAt)
}

// ── Baseline, rhythm ──────────────────────────────────────────────

export function addBaseline(test: Omit<BaselineTest, 'id' | 'takenAt' | 'updatedAt'>, applyMode: boolean | 'up' | 'match' = true): BaselineTest {
  const at = nowIso()
  const entry: BaselineTest = { id: uid(), takenAt: at, updatedAt: at, ...test }
  const mode = applyMode === true ? 'up' : applyMode === false ? 'none' : applyMode
  store.set((s) => {
    let program = s.program
    if (mode !== 'none') {
      const L = startingLevel(getProgram(s.program.programId, s), test)
      if (mode === 'match' && L !== program.level) {
        program = { ...program, level: L, goodStreak: 0, lastChange: { at, kind: L > program.level ? 'up' : 'down' } }
      } else if (mode === 'up' && L > program.level) {
        program = { ...program, level: L, goodStreak: 0, lastChange: { at, kind: 'up' } }
      }
    }
    return { ...s, baselines: [...s.baselines, entry], program }
  })
  checkAchievements()
  return entry
}

export function recordRhythm(score: number, durationSeconds: number, tensionSeconds: number): string[] {
  const at = nowIso()
  store.set((s) => ({
    ...s,
    rhythmBest: Math.max(s.rhythmBest, score),
    sessions: [
      ...s.sessions,
      {
        id: uid(),
        kind: 'rhythm',
        startedAt: new Date(Date.now() - durationSeconds * 1000).toISOString(),
        endedAt: at,
        programId: 'rhythm',
        programName: 'Rhythm',
        level: 0,
        deload: false,
        completed: true,
        discomfort: false,
        durationSeconds,
        tensionSeconds,
        longestHoldSeconds: 0,
        flicks: 0,
        contractions: 0,
        sets: [],
        score,
        updatedAt: at,
      },
    ],
  }))
  return checkAchievements()
}

// ── Achievements ───────────────────────────────────────────────────────────

export function checkAchievements(): string[] {
  const s = store.get()
  const now = new Date()
  const target = currentPlan(s, now).params.sessionsPerDay
  const xp = xpLedger(s.sessions, target, now).total + recoveryXp(s.recovery, now).total + practiceXp(s.practice)
  const fresh = newlyEarned({ sessions: s.sessions, baselines: s.baselines, rhythmBest: s.rhythmBest, xp, today: now }, s.achievements)
  if (fresh.length) {
    const at = nowIso()
    store.set((st) => ({ ...st, achievements: { ...st.achievements, ...Object.fromEntries(fresh.map((id) => [id, at])) } }))
  }
  return fresh
}

// ── Data export / import ───────────────────────────────────────────────────

export function exportJson(): string {
  const { userId: _u, lastSyncAt: _l, dirtyAt: _d, account: _a, recoveryLock: _k, ...rest } = store.get()
  return JSON.stringify({ app: 'floor', exportedAt: nowIso(), ...rest }, null, 2)
}

export function importJson(text: string) {
  const data = JSON.parse(text) as Partial<AppState> & { app?: string }
  if (data.app !== 'floor' || data.version !== 1) throw new Error('This file is not a Floor export.')
  store.set((s) => ({
    ...s,
    ...data,
    settings: { ...s.settings, ...data.settings },
    recovery: data.recovery ? { ...defaultRecovery(), ...data.recovery, events: data.recovery.events ?? [], deletedIds: data.recovery.deletedIds ?? [] } : s.recovery,
    practice: data.practice ? { ...defaultPractice(), ...data.practice, sessions: data.practice.sessions ?? [], deletedSessionIds: data.practice.deletedSessionIds ?? [], stories: data.practice.stories ?? [], deletedStoryIds: data.practice.deletedStoryIds ?? [] } : s.practice,
    userId: s.userId,
    account: s.account,
  }))
  checkAchievements()
}

export { TRAINING }
