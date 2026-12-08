import type { NotificationsAdapter } from '../types'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export const isIOS = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
export const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

/** Web Push via the service worker. Requires a VAPID public key and (on iOS) a Home Screen install. */
export function createWebNotifications(): NotificationsAdapter {
  const hasApis = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  const supported = hasApis && !!VAPID
  let limitation: string | null = null
  if (isIOS() && !isStandalone()) limitation = 'On iPhone and iPad, push reminders only work after you add Floor to your Home Screen (Share → Add to Home Screen).'
  else if (!VAPID) limitation = 'Push reminders are not configured on this server yet. In-app reminders and calendar export still work.'
  else if (!hasApis) limitation = "This browser doesn't support push notifications. In-app reminders and calendar export still work."

  const registration = async () => (await navigator.serviceWorker.getRegistration()) ?? null

  return {
    supported,
    limitation,
    permission: () => (hasApis ? Notification.permission : 'unsupported'),
    async subscribe() {
      if (!supported) return null
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return null
      const reg = await registration()
      if (!reg) return null
      const existing = await reg.pushManager.getSubscription()
      const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID!) }))
      return sub.toJSON()
    },
    async unsubscribe() {
      const reg = hasApis ? await registration() : null
      const sub = await reg?.pushManager.getSubscription()
      await sub?.unsubscribe()
    },
    async current() {
      const reg = hasApis ? await registration() : null
      const sub = await reg?.pushManager.getSubscription()
      return sub ? sub.toJSON() : null
    },
  }
}
