import { Workbox } from 'workbox-window'
import { useSyncExternalStore } from 'react'

// Service worker registration with a user-confirmed update, so a new version
// never reloads the page in the middle of a workout.

let waiting = false
const listeners = new Set<() => void>()
let wb: Workbox | null = null

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  wb = new Workbox(`${import.meta.env.BASE_URL}sw.js`, { type: 'module', scope: import.meta.env.BASE_URL })
  wb.addEventListener('waiting', () => {
    waiting = true
    listeners.forEach((l) => l())
  })
  wb.addEventListener('controlling', () => window.location.reload())
  void wb.register()
}

export function applyUpdate() {
  wb?.messageSkipWaiting()
}

export function useUpdateAvailable() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => waiting,
  )
}
