import type { SessionLog } from './types'

export interface ReminderLike {
  id: string
  time: string
  days: number[]
  enabled: boolean
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/**
 * The reminder that is "due" right now for the in-app banner: one scheduled
 * earlier today (within the last `windowMinutes`) with no session started since.
 */
export function dueReminder(reminders: ReminderLike[], sessions: SessionLog[], now: Date = new Date(), windowMinutes = 180): ReminderLike | null {
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const candidates = reminders
    .filter((r) => r.enabled && r.days.includes(now.getDay()))
    .filter((r) => {
      const m = minutesOf(r.time)
      return m <= nowMin && nowMin - m <= windowMinutes
    })
    .sort((a, b) => minutesOf(b.time) - minutesOf(a.time))
  const r = candidates[0]
  if (!r) return null
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), ...(r.time.split(':').map(Number) as [number, number]))
  const doneSince = sessions.some((s) => new Date(s.startedAt) >= at)
  return doneSince ? null : r
}

export function nextReminder(reminders: ReminderLike[], now: Date = new Date()): Date | null {
  let best: Date | null = null
  for (let offset = 0; offset < 8; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    for (const r of reminders) {
      if (!r.enabled || !r.days.includes(day.getDay())) continue
      const [h, m] = r.time.split(':').map(Number)
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
      if (at > now && (!best || at < best)) best = at
    }
    if (best) return best
  }
  return best
}

const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const pad = (n: number) => String(n).padStart(2, '0')

/** An .ics calendar with one weekly recurring event per reminder. */
export function buildIcs(reminders: ReminderLike[], opts: { title: string; url: string; now?: Date }): string {
  const now = opts.now ?? new Date()
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const events = reminders
    .filter((r) => r.enabled && r.days.length)
    .map((r) => {
      const [h, m] = r.time.split(':').map(Number)
      const start = `${date}T${pad(h)}${pad(m)}00`
      const endMin = (h * 60 + m + 5) % (24 * 60)
      const end = `${date}T${pad(Math.floor(endMin / 60))}${pad(endMin % 60)}00`
      return [
        'BEGIN:VEVENT',
        `UID:floor-${r.id}@floor.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${r.days.map((d) => ICS_DAYS[d]).join(',')}`,
        `SUMMARY:${opts.title}`,
        `DESCRIPTION:${opts.url}`,
        `URL:${opts.url}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${opts.title}`,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Floor//Reminders//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}
