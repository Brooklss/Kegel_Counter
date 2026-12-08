import { useSyncExternalStore } from 'react'
import { platform, type AuthUser } from '@/platform'
import { store, type CachedAccount } from './store'

// Who is signed in, available synchronously to the whole UI.
//
// The last account is cached in the local store, so the account badge shows the
// right person instantly on cold start and keeps showing it offline (an expired
// token can't be refreshed without a network, but that is not a sign-out). Only
// an explicit sign-out, or the server confirming there is no session, clears it.

export interface AuthState {
  user: AuthUser | null
  /** False until the first check against the auth server finished (or timed out). */
  ready: boolean
  /** Showing the cached account because the server couldn't be reached. */
  cached: boolean
}

let state: AuthState = { user: null, ready: !platform.auth.available, cached: false }
const listeners = new Set<() => void>()
const set = (next: AuthState) => {
  state = next
  listeners.forEach((l) => l())
}

function remember(u: AuthUser) {
  const a: CachedAccount = { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatarUrl, provider: u.provider }
  const prev = store.get().account
  if (JSON.stringify(prev) !== JSON.stringify(a)) store.set((s) => ({ ...s, account: a }), { dirty: false })
}

function forget() {
  if (store.get().account) store.set((s) => ({ ...s, account: undefined }), { dirty: false })
}

function signedIn(u: AuthUser) {
  remember(u)
  set({ user: u, ready: true, cached: false })
}

function unreachable() {
  const a = store.get().account
  set({ user: a ?? null, ready: true, cached: !!a })
}

function guest() {
  forget()
  set({ user: null, ready: true, cached: false })
}

let started = false

/** Resolve the current session before first render. Never blocks longer than `timeoutMs`. */
export async function initAuth(timeoutMs = 4000) {
  if (started) return
  started = true
  if (!platform.auth.available) return set({ user: null, ready: true, cached: false })

  const a = store.get().account
  if (a) set({ user: a, ready: false, cached: true })

  platform.auth.onChange((u, signedOut) => {
    if (u) signedIn(u)
    else if (signedOut) guest()
    // A null session for any other reason (e.g. a refresh that failed offline) is left to getUser below.
  })

  // Offline, an expired token can't be refreshed (supabase-js keeps retrying for ~30 s): don't make the user wait.
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), offline ? 600 : timeoutMs))
  try {
    const u = await Promise.race([platform.auth.getUser(), timeout])
    if (u === 'timeout') unreachable()
    else if (u) signedIn(u)
    else if (typeof navigator !== 'undefined' && !navigator.onLine) unreachable()
    else guest()
  } catch {
    unreachable()
  }
}

export const getAuth = () => state

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}
