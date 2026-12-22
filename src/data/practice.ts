import { defaultPractice, type PracticeSession, type PracticeState, type SavedStory } from '@/domain/practice'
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

export function saveStory(input: { id?: string; title: string; body: string; mood?: string; favorite?: boolean }): SavedStory {
  const now = nowIso()
  const cleanTitle = input.title.trim() || 'Untitled story'
  const cleanBody = input.body.trim().slice(0, 50_000)
  let saved!: SavedStory
  setPractice((p) => {
    const prev = input.id ? p.stories.find((s) => s.id === input.id) : undefined
    saved = {
      id: prev?.id ?? uid(),
      title: cleanTitle,
      body: cleanBody,
      mood: input.mood ?? prev?.mood,
      favorite: input.favorite ?? prev?.favorite ?? false,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    }
    return {
      ...p,
      stories: [...p.stories.filter((s) => s.id !== saved.id), saved],
      deletedStoryIds: p.deletedStoryIds.filter((x) => x !== saved.id),
    }
  })
  return saved
}

export function toggleStoryFavorite(id: string) {
  const now = nowIso()
  setPractice((p) => ({
    ...p,
    stories: p.stories.map((s) => (s.id === id ? { ...s, favorite: !s.favorite, updatedAt: now } : s)),
  }))
}

export function deleteStory(id: string) {
  setPractice((p) => ({
    ...p,
    stories: p.stories.filter((s) => s.id !== id),
    deletedStoryIds: [...new Set([...p.deletedStoryIds, id])],
  }))
}

export function resetPracticeData() {
  setPractice((p) => ({
    ...defaultPractice(),
    deletedSessionIds: [...new Set([...p.deletedSessionIds, ...p.sessions.map((s) => s.id)])],
    deletedStoryIds: [...new Set([...p.deletedStoryIds, ...p.stories.map((s) => s.id)])],
  }))
}
