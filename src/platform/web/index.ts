import type { Platform } from '../types'
import { createWebAuth } from './auth'
import { createWebHaptics } from './haptics'
import { createWebNotifications } from './notifications'
import { createWebStorage } from './storage'

export function createWebPlatform(): Platform {
  return {
    id: 'web',
    auth: createWebAuth(),
    haptics: createWebHaptics(),
    notifications: createWebNotifications(),
    storage: createWebStorage(),
    themeHints: () => null,
  }
}
