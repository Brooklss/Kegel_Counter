import type { User } from '@supabase/supabase-js'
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

/** Supabase Auth with Google OAuth. Unavailable (guest-only) when Supabase isn't configured. */
export function createWebAuth(): AuthAdapter {
  return {
    available: !!supabase,
    methodLabel: 'Continue with Google',
    async getUser() {
      if (!supabase) return null
      const { data } = await supabase.auth.getSession()
      return toUser(data.session?.user)
    },
    async signIn() {
      if (!supabase) throw new Error('Sign-in is not configured. See SETUP.md.')
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: new URL('settings', window.location.origin + import.meta.env.BASE_URL).href },
      })
      if (error) throw error
    },
    async signOut() {
      await supabase?.auth.signOut()
    },
    onChange(cb) {
      if (!supabase) return () => {}
      const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(toUser(session?.user)))
      return () => data.subscription.unsubscribe()
    },
  }
}
