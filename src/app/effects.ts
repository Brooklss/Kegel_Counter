import { useEffect } from 'react'
import { useSettings } from '@/data/store'
import { platform } from '@/platform'

const THEME_COLORS = { dark: '#0b1016', light: '#f6f6f3', warm: '#f3ece3' } as const

/** Applies theme, discreet-mode identity (name, icon, manifest) and platform theme hints. */
export function useAppearance() {
  const { theme, discreet } = useSettings()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
    const hints = platform.themeHints()
    if (hints?.vars) for (const [k, v] of Object.entries(hints.vars)) root.style.setProperty(k, v)
  }, [theme])

  useEffect(() => {
    document.title = discreet ? 'Daily' : 'Floor'
    const base = import.meta.env.BASE_URL
    const set = (id: string, path: string) => document.getElementById(id)?.setAttribute('href', base + path)
    set('app-manifest', discreet ? 'manifest-discreet.webmanifest' : 'manifest.webmanifest')
    set('app-favicon', discreet ? 'icons/discreet.svg' : 'icons/icon.svg')
    set('app-touch-icon', discreet ? 'icons/discreet-apple-touch-icon.png' : 'icons/apple-touch-icon.png')
  }, [discreet])
}

/** The name shown in the UI header (neutral in discreet mode). */
export function useAppName() {
  return useSettings().discreet ? 'Daily' : 'Floor'
}
