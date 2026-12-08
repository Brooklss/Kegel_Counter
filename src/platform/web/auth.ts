import { isAuthRetryableFetchError, type User } from '@supabase/supabase-js'
import { supabase } from '@/data/supabase'
import type { AuthAdapter, AuthUser } from '../types'

const toUser = (u: User | null | undefined): AuthUser | null =>
  u
    ? {
        id: u.id,
        email: u.email ?? undefined,
        name: (u.user_metadata?.full_name as string) ?? (u.user_metadata?.name as string) ?? undefined,
        avatarUrl: (u.user_metadata?.avatar_url as string) ?? undefined,
        provider: u.app_metadata?.provider ?? 'unknown',
      }
    : null

function returnUrl(): string {
  const base = window.location.origin + import.meta.env.BASE_URL
  const path = window.location.pathname.slice(import.meta.env.BASE_URL.length)
  return new URL(path.startsWith('onboarding') ? '' : path, base).href
}

/** Supabase Auth with Google OAuth. Unavailable (guest-only) when Supabase isn't configured. */
export function createWebAuth(): AuthAdapter {
  return {
    available: !!supabase,
    methodLabel: 'Continue with Google',
    async getUser() {
      if (!supabase) return null
      const { data, error } = await supabase.auth.getSession()
      // Network failure while refreshing an expired token: the session is still stored, we just can't confirm it now.
      if (error && isAuthRetryableFetchError(error)) throw error
      return toUser(data.session?.user)
    },
    async signIn() {
      if (!supabase) throw new Error('Sign-in is not configured. See SETUP.md.')
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        // Come back to the page the user signed in from; from onboarding, go to the app root so a
        // returning user lands on their dashboard once their account is restored.
        options: { redirectTo: returnUrl() },
      })
      if (error) throw error
    },
    async signOut() {
      await supabase?.auth.signOut()
    },
    onChange(cb) {
      if (!supabase) return () => {}
      const { data } = supabase.auth.onAuthStateChange((event, session) => cb(toUser(session?.user), event === 'SIGNED_OUT'))
      return () => data.subscription.unsubscribe()
    },
  }
}
