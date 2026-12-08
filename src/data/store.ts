import { useSyncExternalStore } from 'react'
import { newProgramState } from '@/domain/engine'
import type { BaselineTest, ProgramDef, ProgramState, SessionLog, SymptomLog } from '@/domain/types'
import { platform } from '@/platform'

// Local-first app state. The device is always the source of truth for the UI;
// when signed in, src/data/sync.ts mirrors it to Supabase in the background.

export type ThemeName = 'dark' | 'light' | 'warm'

export interface Reminder {
  id: string
  /** Local time, HH:MM. */
  time: string
  /** 0 = Sunday … 6 = Saturday. */
  days: number[]
  enabled: boolean
}

export interface Settings {
  theme: ThemeName
  /** No words in the player, neutral app name and icon. */
  discreet: boolean
  haptics: boolean
  tones: boolean
  voice: boolean
  /** 0–1 */
  volume: number
  /** Let the engine change your level from your ratings. Off = you set the level yourself. */
  autoProgress: boolean
  /** Optional extra journal metric; empty string = off. */
  customMetric: string
  remindersEnabled: boolean
  pushEnabled: boolean
  reminders: Reminder[]
}

export interface AppState {
  version: 1
  onboarded: boolean
  disclaimerAcceptedAt?: string
  settings: Settings
  program: ProgramState
  customPrograms: ProgramDef[]
  sessions: SessionLog[]
  baselines: BaselineTest[]
  symptoms: SymptomLog[]
  /** achievement id → ISO time earned */
  achievements: Record<string, string>
  rhythmBest: number
  /** Set when repeated discomfort triggered the physiotherapist note. */
  safetyNoticeAt?: string
  safetyDismissedAt?: string
  /** Supabase user id the local data belongs to (undefined = guest). */
  userId?: string
  lastSyncAt?: string
  /** Bumped on any change that should be pushed to the server. */
  dirtyAt?: string
  settingsUpdatedAt?: string
}

export const DEFAULT_REMINDERS: Reminder[] = [
  { id: 'morning', time: '08:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: true },
  { id: 'midday', time: '13:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: true },
  { id: 'evening', time: '20:30', days: [0, 1, 2, 3, 4, 5, 6], enabled: true },
]

export function defaultState(): AppState {
  const now = new Date().toISOString()
  return {
    version: 1,
    onboarded: false,
    settings: {
      theme: 'dark',
      discreet: false,
      haptics: true,
      tones: true,
      voice: false,
      volume: 0.6,
      autoProgress: true,
      customMetric: '',
      remindersEnabled: true,
      pushEnabled: false,
      reminders: DEFAULT_REMINDERS,
    },
    program: newProgramState('beginner', now),
    customPrograms: [],
    sessions: [],
    baselines: [],
    symptoms: [],
    achievements: {},
    rhythmBest: 0,
  }
}

const KEY = 'floor:state:v1'
let state: AppState = defaultState()
const listeners = new Set<() => void>()
let persistTimer: ReturnType<typeof setTimeout> | undefined

function emit() {
  for (const l of listeners) l()
}

async function persistNow() {
  clearTimeout(persistTimer)
  persistTimer = undefined
  await platform.storage.set(KEY, state)
}

export const store = {
  get: (): AppState => state,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  /** Replace state via an updater. Persists (debounced) automatically. */
  set(updater: (s: AppState) => AppState, opts: { dirty?: boolean } = { dirty: true }) {
    const next = updater(state)
    if (next === state) return
    state = opts.dirty ? { ...next, dirtyAt: new Date().toISOString() } : next
    emit()
    clearTimeout(persistTimer)
    persistTimer = setTimeout(persistNow, 250)
  },
  flush: persistNow,
  async hydrate() {
    try {
      const saved = await platform.storage.get<AppState>(KEY)
      if (saved?.version === 1) {
        const d = defaultState()
        state = { ...d, ...saved, settings: { ...d.settings, ...saved.settings } }
      }
    } catch (e) {
      console.warn('Could not load saved data', e)
    }
    emit()
  },
  async reset() {
    state = defaultState()
    await platform.storage.del(KEY)
    emit()
  },
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && persistTimer) void persistNow()
  })
}

/** Subscribe a component to the whole app state (stable reference between changes). */
export function useAppState(): AppState {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

export function useSettings(): Settings {
  return useAppState().settings
}

export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
      })
