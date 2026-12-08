import { useAuth } from '@/data/auth'
import type { AuthUser } from '@/platform'

export function useAuthUser(): { user: AuthUser | null; loading: boolean; cached: boolean } {
  const { user, ready, cached } = useAuth()
  return { user, loading: !ready, cached }
}
