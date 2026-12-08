import type { CueKind } from '@/domain/types'

// Platform adapters. The app talks only to these interfaces, so moving to a
// new host (Telegram Mini App, native wrapper) means writing one new folder.

export interface AuthUser {
  id: string
  email?: string
  name?: string
  avatarUrl?: string
  provider: string
}

export interface AuthAdapter {
  /** False when no backend is configured (pure guest mode). */
  readonly available: boolean
  /** Button label for the primary sign-in method. */
  readonly methodLabel: string
  /** The signed-in user, or null for a guest. Throws when the auth server can't be reached (e.g. offline), so callers can keep a cached account. */
  getUser(): Promise<AuthUser | null>
  signIn(): Promise<void>
  signOut(): Promise<void>
  /** `signedOut` is true only for an explicit sign-out (not for a session that merely couldn't be refreshed). */
  onChange(cb: (user: AuthUser | null, signedOut: boolean) => void): () => void
}

export interface HapticsAdapter {
  /** True when the device can actually vibrate / tap. When false, the player falls back to audio cues. */
  readonly supported: boolean
  play(cue: CueKind): void
  stop(): void
}

export interface NotificationsAdapter {
  readonly supported: boolean
  /** A short, user-facing note about platform limits (e.g. iOS needs Home Screen install), or null. */
  readonly limitation: string | null
  permission(): NotificationPermission | 'unsupported'
  /** Ask for permission and create a push subscription. Returns null if refused/unavailable. */
  subscribe(): Promise<PushSubscriptionJSON | null>
  unsubscribe(): Promise<void>
  current(): Promise<PushSubscriptionJSON | null>
}

export interface StorageAdapter {
  get<T>(key: string): Promise<T | undefined>
  set<T>(key: string, value: T): Promise<void>
  del(key: string): Promise<void>
}

export interface ThemeHints {
  colorScheme?: 'light' | 'dark'
  /** CSS variables to override (e.g. from Telegram themeParams). */
  vars?: Record<string, string>
}

export interface Platform {
  id: 'web' | 'telegram'
  auth: AuthAdapter
  haptics: HapticsAdapter
  notifications: NotificationsAdapter
  storage: StorageAdapter
  themeHints(): ThemeHints | null
}
