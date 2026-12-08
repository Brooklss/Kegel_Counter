/**
 * Telegram Mini App platform — STUB.
 *
 * The app is a pure static SPA, so it can be opened inside Telegram as a Mini App
 * by pointing a bot's Web App URL at the deployed site. To finish the port:
 *
 * 0. Load Telegram's script before the app bundle when running inside Telegram:
 *      <script src="https://telegram.org/js/telegram-web-app.js"></script>
 *    `detectPlatform()` in ../index.ts switches to this adapter when
 *    `window.Telegram.WebApp.initData` is present.
 *
 * 1. AUTH — Telegram `initData`, not Google.
 *    Google OAuth popups/redirects are blocked inside Telegram's in-app webview,
 *    so Google sign-in cannot be the method here. Instead:
 *      a. Send `Telegram.WebApp.initData` (a signed query string) to a Supabase
 *         Edge Function `telegram-auth` (scaffolded in supabase/functions/telegram-auth).
 *      b. The function validates the HMAC-SHA256 signature with the bot token
 *         (secret = HMAC_SHA256("WebAppData", BOT_TOKEN)) and checks `auth_date` freshness.
 *      c. It looks up `user_identities` (provider = 'telegram', provider_user_id = tg id).
 *         If found → that Supabase user. If not → create a user (admin API) and insert
 *         the identity row. If the request carries an existing Supabase session
 *         (user already signed in with Google on the web), link the Telegram identity
 *         to THAT user instead, so one account has both identities.
 *      d. It returns a session (e.g. via admin `generateLink` + `verifyOtp`, or a
 *         custom JWT signed with the project's JWT secret) and the client calls
 *         `supabase.auth.setSession(...)`.
 *
 * 2. HAPTICS — `Telegram.WebApp.HapticFeedback` (implemented below).
 *    Unlike the web Vibration API, this works on iOS too.
 *
 * 3. REMINDERS — via bot messages, not Web Push.
 *    `reminders.channel = 'telegram'`; the `send-reminders` edge function sends
 *    `sendMessage` to the user's chat id (from user_identities) with a
 *    "Start session" web_app button instead of a push notification.
 *
 * 4. THEME — `Telegram.WebApp.themeParams` mapped onto our CSS variables (below),
 *    plus `Telegram.WebApp.colorScheme`. Listen to the `themeChanged` event.
 *
 * 5. STORAGE — keep IndexedDB (works in the webview). Optionally mirror small
 *    settings to `Telegram.WebApp.CloudStorage`.
 *
 * 6. UX — call `Telegram.WebApp.ready()` and `expand()` on start, use
 *    `BackButton` for in-app back navigation, and `MainButton` for "Begin".
 */
import type { CueKind } from '@/domain/types'
import type { Platform } from '../types'
import { createWebStorage } from '../web/storage'

interface TelegramWebApp {
  initData: string
  colorScheme: 'light' | 'dark'
  themeParams: Partial<Record<'bg_color' | 'secondary_bg_color' | 'text_color' | 'hint_color' | 'button_color' | 'button_text_color', string>>
  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void
    notificationOccurred(type: 'error' | 'success' | 'warning'): void
    selectionChanged(): void
  }
  ready(): void
  expand(): void
}

export const getTelegram = (): TelegramWebApp | undefined =>
  (globalThis as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp

export function createTelegramPlatform(): Platform {
  const tg = getTelegram()!
  tg.ready()
  tg.expand()

  const haptic: Record<CueKind, () => void> = {
    squeeze: () => tg.HapticFeedback.impactOccurred('heavy'),
    hold: () => tg.HapticFeedback.selectionChanged(),
    release: () => {
      tg.HapticFeedback.impactOccurred('light')
      setTimeout(() => tg.HapticFeedback.impactOccurred('light'), 110)
    },
    rest: () => tg.HapticFeedback.impactOccurred('soft'),
    cough: () => tg.HapticFeedback.notificationOccurred('warning'),
    done: () => tg.HapticFeedback.notificationOccurred('success'),
  }

  return {
    id: 'telegram',
    auth: {
      available: false, // TODO: implement initData → telegram-auth edge function (see step 1 above)
      methodLabel: 'Continue with Telegram',
      getUser: async () => null,
      signIn: async () => {
        throw new Error('Telegram sign-in is not implemented yet.')
      },
      signOut: async () => {},
      onChange: () => () => {},
    },
    haptics: { supported: true, play: (cue) => haptic[cue](), stop: () => {} },
    notifications: {
      supported: false,
      limitation: 'Inside Telegram, reminders will arrive as messages from the Floor bot.',
      permission: () => 'unsupported',
      subscribe: async () => null,
      unsubscribe: async () => {},
      current: async () => null,
    },
    storage: createWebStorage(),
    themeHints: () => {
      const p = tg.themeParams
      const vars: Record<string, string> = {}
      if (p.bg_color) vars['--bg'] = p.bg_color
      if (p.secondary_bg_color) vars['--bg-2'] = p.secondary_bg_color
      if (p.text_color) vars['--ink'] = p.text_color
      if (p.hint_color) vars['--ink-3'] = p.hint_color
      if (p.button_color) vars['--accent-a'] = p.button_color
      if (p.button_text_color) vars['--on-accent'] = p.button_text_color
      return { colorScheme: tg.colorScheme, vars }
    },
  }
}
