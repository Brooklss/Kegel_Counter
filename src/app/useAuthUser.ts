import { useEffect, useState } from 'react'
import { platform, type AuthUser } from '@/platform'

export function useAuthUser(): { user: AuthUser | null; loading: boolean } {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(platform.auth.available)
  useEffect(() => {
    let alive = true
    void platform.auth.getUser().then((u) => {
      if (!alive) return
      setUser(u)
      setLoading(false)
    })
    const off = platform.auth.onChange((u) => setUser(u))
    return () => {
      alive = false
      off()
    }
  }, [])
  return { user, loading }
}
