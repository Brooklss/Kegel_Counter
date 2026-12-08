// Supabase Edge Function: send-reminders
// Called every 5 minutes by pg_cron (see migrations/*_reminder_cron.sql).
// Sends a Web Push to every subscribed device of users whose reminder time
// passed within the last 5 minutes in their own time zone, unless they
// already trained in the last 2 hours.
//
// Secrets (npx supabase secrets set ...): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT, CRON_SECRET. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are
// provided automatically.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const WINDOW_MINUTES = 5
const SKIP_IF_TRAINED_WITHIN_MINUTES = 120

interface ReminderRow {
  id: string
  user_id: string
  time_local: string
  days: number[]
  timezone: string
  last_sent_at: string | null
}

/** Local weekday (0 = Sunday) and minutes past midnight in a time zone. */
function localClock(now: Date, timeZone: string): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0'
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
}

function isDue(r: ReminderRow, now: Date): boolean {
  let clock
  try {
    clock = localClock(now, r.timezone || 'UTC')
  } catch {
    clock = localClock(now, 'UTC')
  }
  const [h, m] = r.time_local.split(':').map(Number)
  const target = h * 60 + m
  const diff = clock.minutes - target
  if (!r.days.includes(clock.day) || diff < 0 || diff >= WINDOW_MINUTES) return false
  if (r.last_sent_at && now.getTime() - new Date(r.last_sent_at).getTime() < 30 * 60_000) return false
  return true
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Unauthorized', { status: 401 })

  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!vapidPublic || !vapidPrivate) return new Response('VAPID keys not configured', { status: 500 })
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', vapidPublic, vapidPrivate)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const now = new Date()

  const { data: reminders, error } = await sb.from('reminders').select('id,user_id,time_local,days,timezone,last_sent_at').eq('enabled', true).eq('channel', 'push')
  if (error) return new Response(error.message, { status: 500 })

  const due = (reminders as ReminderRow[]).filter((r) => isDue(r, now))
  const users = [...new Set(due.map((r) => r.user_id))]
  let sent = 0
  let skipped = 0
  let removed = 0

  for (const userId of users) {
    const since = new Date(now.getTime() - SKIP_IF_TRAINED_WITHIN_MINUTES * 60_000).toISOString()
    const { count } = await sb.from('sessions').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('started_at', since)
    if ((count ?? 0) > 0) {
      skipped++
      continue
    }
    const { data: profile } = await sb.from('profiles').select('settings').eq('id', userId).maybeSingle()
    const discreet = Boolean((profile?.settings as { discreet?: boolean } | null)?.discreet)
    const payload = JSON.stringify(
      discreet
        ? { title: 'Daily', body: 'A gentle reminder.', url: '/play', discreet: true }
        : { title: 'Floor', body: 'Time for a short session. A few calm minutes.', url: '/play' },
    )
    const { data: subs } = await sb.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('user_id', userId)
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 30, urgency: 'normal' })
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) {
          await sb.from('push_subscriptions').delete().eq('id', s.id)
          removed++
        } else console.error('push failed', code, e)
      }
    }
  }

  if (due.length) await sb.from('reminders').update({ last_sent_at: now.toISOString() }).in('id', due.map((r) => r.id))

  return Response.json({ due: due.length, users: users.length, sent, skipped, removed })
})
