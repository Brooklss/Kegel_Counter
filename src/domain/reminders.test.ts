import { describe, expect, it } from 'vitest'
import { buildIcs, dueReminder, nextReminder } from './reminders'
import type { SessionLog } from './types'

const every = [0, 1, 2, 3, 4, 5, 6]
const rem = [
  { id: 'a', time: '08:00', days: every, enabled: true },
  { id: 'b', time: '13:00', days: every, enabled: true },
  { id: 'c', time: '20:55', days: [1], enabled: true },
]
const s = (d: Date) => ({ startedAt: d.toISOString() }) as SessionLog

describe('reminders', () => {
  it('finds the most recent due reminder without a session since', () => {
    const now = new Date(2026, 2, 4, 13, 30)
    expect(dueReminder(rem, [], now)?.id).toBe('b')
    expect(dueReminder(rem, [s(new Date(2026, 2, 4, 13, 10))], now)).toBeNull()
    expect(dueReminder(rem, [], new Date(2026, 2, 4, 18, 0))).toBeNull() // outside the 3h window
  })
  it('computes the next reminder time', () => {
    expect(nextReminder(rem, new Date(2026, 2, 4, 14, 0))).toEqual(new Date(2026, 2, 5, 8, 0))
  })
  it('builds a valid weekly ics', () => {
    const ics = buildIcs(rem, { title: 'Floor session', url: 'https://x', now: new Date(2026, 2, 4, 9) })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH,FR,SA')
    expect(ics).toContain('DTSTART:20260304T205500')
    expect(ics).toContain('DTEND:20260304T210000')
  })
})
