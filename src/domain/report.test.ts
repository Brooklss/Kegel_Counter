import { describe, expect, it } from 'vitest'
import { buildReport, sessionsCsv } from './report'
import type { SessionLog, SymptomLog } from './types'

const s = (d: Date, extra: Partial<SessionLog> = {}): SessionLog => ({
  id: d.toISOString(),
  startedAt: d.toISOString(),
  endedAt: d.toISOString(),
  programId: 'beginner',
  programName: 'Foundations',
  level: 0,
  deload: false,
  completed: true,
  discomfort: false,
  durationSeconds: 300,
  tensionSeconds: 60,
  longestHoldSeconds: 4,
  flicks: 10,
  contractions: 20,
  sets: [],
  updatedAt: d.toISOString(),
  ...extra,
})
const sym = (date: string, leaks: number): SymptomLog => ({ id: date, date, leaks, urgency: 3, confidence: 5, updatedAt: date })

describe('reports', () => {
  // Weeks starting Mon 2 Mar and Mon 9 Mar 2026
  const sessions = [
    s(new Date(2026, 2, 2, 9)),
    s(new Date(2026, 2, 9, 9), { tensionSeconds: 120, longestHoldSeconds: 6 }),
    s(new Date(2026, 2, 10, 9), { discomfort: true, notes: 'a "tight" day, ok' }),
  ]
  const symptoms = [sym('2026-03-03', 6), sym('2026-03-10', 4)]

  it('summarises a week against the previous one', () => {
    const r = buildReport('week', new Date(2026, 2, 11), { sessions, symptoms, nextGoal: 'Hold 5s' }, new Date(2026, 2, 15, 20))
    expect(r.stats.sessions).toBe(2)
    expect(r.stats.tensionMinutes).toBe(3)
    expect(r.previous.sessions).toBe(1)
    expect(r.improved.join(' ')).toMatch(/Time under tension up 200%/)
    expect(r.improved.join(' ')).toMatch(/Longest hold grew from 4s to 6s/)
    expect(r.improved.join(' ')).toMatch(/Leak score down/)
    expect(r.watch.join(' ')).toMatch(/Discomfort flagged in 1 session/)
  })

  it('exports CSV with escaping', () => {
    const csv = sessionsCsv(sessions)
    expect(csv.split('\n')).toHaveLength(4)
    expect(csv).toContain('"a ""tight"" day, ok"')
  })
})
