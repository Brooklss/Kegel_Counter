import { createTelegramPlatform, getTelegram } from './telegram'
import type { Platform } from './types'
import { createWebPlatform } from './web'

export type * from './types'

function detectPlatform(): Platform {
  const tg = getTelegram()
  if (tg?.initData) return createTelegramPlatform()
  return createWebPlatform()
}

/** The single platform instance for this run of the app. */
export const platform: Platform = detectPlatform()
