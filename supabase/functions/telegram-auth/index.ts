// Supabase Edge Function: telegram-auth — SCAFFOLD for the Telegram Mini App.
// See src/platform/telegram/index.ts for the full plan.
//
// Implemented: validation of Telegram WebApp `initData` (HMAC-SHA256 with the
// bot token) and lookup of the matching account in public.user_identities.
// TODO: create/link the Supabase user and mint a session for the client.
//
// Secret: TELEGRAM_BOT_TOKEN (npx supabase secrets set TELEGRAM_BOT_TOKEN=...)
import { createClient } from 'npm:@supabase/supabase-js@2'

const MAX_AGE_SECONDS = 24 * 60 * 60

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data))
}
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

/** https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
async function validateInitData(initData: string, botToken: string) {
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return null
  params.delete('hash')
  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
  const secret = await hmac(new TextEncoder().encode('WebAppData'), botToken)
  if (hex(await hmac(secret, checkString)) !== hash) return null
  const authDate = Number(params.get('auth_date'))
  if (!authDate || Date.now() / 1000 - authDate > MAX_AGE_SECONDS) return null
  const user = JSON.parse(params.get('user') ?? 'null') as { id: number; first_name?: string; username?: string } | null
  return user
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN')
  if (!botToken) return json({ error: 'TELEGRAM_BOT_TOKEN not configured' }, 500)

  const { initData } = (await req.json().catch(() => ({}))) as { initData?: string }
  const tgUser = initData ? await validateInitData(initData, botToken) : null
  if (!tgUser) return json({ error: 'Invalid Telegram initData' }, 401)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: identity } = await sb.from('user_identities').select('user_id').eq('provider', 'telegram').eq('provider_user_id', String(tgUser.id)).maybeSingle()

  // TODO(telegram):
  //  1. If no identity: if the request has a valid Supabase JWT (user already signed in with Google),
  //     link to that user; otherwise create a user with sb.auth.admin.createUser(...).
  //     Then insert { user_id, provider: 'telegram', provider_user_id: tgUser.id, telegram_chat_id } into user_identities.
  //  2. Mint a session for that user (e.g. admin.generateLink({ type: 'magiclink' }) and return the
  //     hashed token for the client to verifyOtp(), or sign a JWT with the project's JWT secret).
  return json({ telegramUserId: tgUser.id, linkedUserId: identity?.user_id ?? null, status: 'validated; session minting not implemented yet' }, 501)
})

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
