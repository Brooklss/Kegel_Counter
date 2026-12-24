import { useSyncExternalStore } from 'react'
import { newProgramState } from '@/domain/engine'
import { cleanPractice, defaultPractice, hasOldStories, type PracticeState } from '@/domain/practice'
import { defaultRecovery, type RecoveryState } from '@/domain/recovery'
import type { BaselineTest, ProgramDef, ProgramState, SessionLog } from '@/domain/types'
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
  /** Neutral words in the player, neutral app name and icon. */
  discreet: boolean
  haptics: boolean
  tones: boolean
  voice: boolean
  /** 0–1 */
  volume: number
  /** Keep audio/haptic timer running if the screen locks or app goes to background. */
  keepRunningInBackground: boolean
  /** Let the engine change your level from your ratings. Off = you set the level yourself. */
  autoProgress: boolean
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
  /** Tombstones for deleted items so cloud sync deletes them instead of re-downloading them. */
  deletedSessionIds?: string[]
  deletedProgramIds?: string[]
  /** achievement id → ISO time earned */
  achievements: Record<string, string>
  rhythmBest: number
  /** Quit-porn tracker (synced inside the profile row). */
  recovery: RecoveryState
  /** Start-stop control practice (synced inside the profile row). */
  practice: PracticeState
  /** SHA-256 of the PIN that hides the quit section on this device (never synced). */
  recoveryLock?: string
  /** Set when repeated discomfort triggered the physiotherapist note. */
  safetyNoticeAt?: string
  safetyDismissedAt?: string
  /** Supabase user id the local data belongs to (undefined = guest). Set after the first successful sync for that account. */
  userId?: string
  /** Last signed-in account, cached so the account badge works offline and on cold start. */
  account?: CachedAccount
  lastSyncAt?: string
  /** Bumped on any change that should be pushed to the server. */
  dirtyAt?: string
  settingsUpdatedAt?: string
}

export interface CachedAccount {
  id: string
  email?: string
  name?: string
  avatarUrl?: string
  provider: string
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
      voice: true,
      volume: 0.6,
      keepRunningInBackground: false,
      autoProgress: true,
      remindersEnabled: true,
      pushEnabled: false,
      reminders: DEFAULT_REMINDERS,
    },
    program: newProgramState('beginner', now),
    customPrograms: [],
    sessions: [],
    baselines: [],
    deletedSessionIds: [],
    deletedProgramIds: [],
    achievements: {},
    rhythmBest: 0,
    recovery: defaultRecovery(now),
    practice: defaultPractice(),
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
        // Drop data from removed features (the symptom journal) so it isn't carried around or exported.
        const { symptoms: _symptoms, ...rest } = saved as AppState & { symptoms?: unknown }
        const { customMetric: _metric, ...settings } = (saved.settings ?? {}) as Settings & { customMetric?: unknown }
        state = {
          ...d,
          ...rest,
          deletedSessionIds: rest.deletedSessionIds ?? [],
          deletedProgramIds: rest.deletedProgramIds ?? [],
          settings: { ...d.settings, ...settings },
          recovery: { ...d.recovery, ...rest.recovery },
          practice: cleanPractice(rest.practice),
        }
        // The postpartum program was retired; move anyone on it to Foundations at the same level.
        if (state.program.programId === 'postpartum') state = { ...state, program: { ...state.program, programId: 'beginner' } }
        // Overwrite the stored copy now, so deleted stories don't sit on the device until the next change.
        if (hasOldStories(rest.practice)) await persistNow()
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
