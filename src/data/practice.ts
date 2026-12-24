import { defaultPractice, type PracticeSession, type PracticeState } from '@/domain/practice'
import { checkAchievements } from './actions'
import { store, uid, useAppState } from './store'

const nowIso = () => new Date().toISOString()

export function usePractice(): PracticeState {
  return useAppState().practice
}

function setPractice(update: (p: PracticeState) => PracticeState) {
  store.set((s) => ({ ...s, practice: update(s.practice) }))
}

export function updatePracticeSettings(patch: Partial<Pick<PracticeState, 'warmupSeconds' | 'pauseSeconds'>>) {
  setPractice((p) => ({ ...p, ...patch }))
}

export function savePracticeSession(s: Omit<PracticeSession, 'id' | 'updatedAt'>): PracticeSession {
  const entry: PracticeSession = { ...s, id: uid(), updatedAt: nowIso() }
  setPractice((p) => ({
    ...p,
    sessions: [...p.sessions, entry],
    deletedSessionIds: p.deletedSessionIds.filter((x) => x !== entry.id),
  }))
  checkAchievements()
  return entry
}

export function deletePracticeSession(id: string) {
  setPractice((p) => ({
    ...p,
    sessions: p.sessions.filter((s) => s.id !== id),
    deletedSessionIds: [...new Set([...p.deletedSessionIds, id])],
  }))
}

export function resetPracticeData() {
  setPractice((p) => ({
    ...defaultPractice(),
    deletedSessionIds: [...new Set([...p.deletedSessionIds, ...p.sessions.map((s) => s.id)])],
    deletedStoryIds: [...new Set([...p.deletedStoryIds, ...p.stories.map((s) => s.id)])],
  }))
}
