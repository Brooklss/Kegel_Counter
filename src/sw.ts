/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> }

// Offline: the whole app shell is precached; every navigation serves index.html.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
// URLs resolve against the worker's scope, so the app works at / or a sub-path (GitHub Pages).
const scoped = (path: string) => new URL(path.replace(/^\/+/, ''), self.registration.scope).href
registerRoute(new NavigationRoute(createHandlerBoundToURL(scoped('index.html'))))

// The page asks us to activate a new version (after the user taps "Reload").
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})

interface ReminderPayload {
  title?: string
  body?: string
  url?: string
  tag?: string
  discreet?: boolean
}

// Reminders sent by the `send-reminders` Supabase edge function.
self.addEventListener('push', (event) => {
  let data: ReminderPayload = {}
  try {
    data = event.data?.json() ?? {}
  } catch {
    data = { body: event.data?.text() }
  }
  const discreet = data.discreet === true
  const title = data.title ?? (discreet ? 'Daily' : 'Floor')
  const body = data.body ?? (discreet ? 'A gentle reminder.' : 'Time for a short session. A few calm minutes.')
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: data.tag ?? 'floor-reminder',
      icon: scoped(discreet ? 'icons/discreet-192.png' : 'icons/icon-192.png'),
      badge: scoped(discreet ? 'icons/discreet-192.png' : 'icons/icon-192.png'),
      data: { url: scoped(data.url ?? '') },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data?.url as string) ?? scoped('')
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const c of clients) {
        if (c.url.startsWith(self.registration.scope)) {
          await c.focus()
          if ('navigate' in c) await (c as WindowClient).navigate(url)
          return
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})
