import { consistency, dayKey, inPeriod, monthPeriod, weekPeriod, workouts, type Period } from './stats'
import type { Rating, SessionLog, SymptomLog } from './types'

export type ReportKind = 'week' | 'month'

export interface PeriodStats {
  sessions: number
  activeDays: number
  consistency: number
  tensionMinutes: number
  minutes: number
  longestHold: number
  flicks: number
  discomfort: number
  avgDifficulty: number | null
  leaks: number | null
  urgency: number | null
  confidence: number | null
}

export interface Report {
  kind: ReportKind
  period: Period
  title: string
  rangeLabel: string
  stats: PeriodStats
  previous: PeriodStats
  improved: string[]
  watch: string[]
  nextGoal: string
}

const RATING_SCORE: Record<Rating, number> = { easy: 1, right: 2, hard: 3, failed: 4 }
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, opts)

export function periodStats(sessions: SessionLog[], symptoms: SymptomLog[], p: Period, today: Date, since?: Date): PeriodStats {
  const ws = workouts(sessions).filter((s) => inPeriod(s.startedAt, p))
  const sy = symptoms.filter((s) => inPeriod(s.date + 'T12:00:00', p))
  return {
    sessions: ws.length,
    activeDays: new Set(ws.map((s) => dayKey(s.startedAt))).size,
    consistency: Math.round(consistency(sessions, p, today, since) * 100),
    tensionMinutes: Math.round((ws.reduce((a, s) => a + s.tensionSeconds, 0) / 60) * 10) / 10,
    minutes: Math.round(ws.reduce((a, s) => a + s.durationSeconds, 0) / 60),
    longestHold: ws.reduce((a, s) => Math.max(a, s.longestHoldSeconds), 0),
    flicks: ws.reduce((a, s) => a + s.flicks, 0),
    discomfort: ws.filter((s) => s.discomfort).length,
    avgDifficulty: avg(ws.filter((s) => s.rating).map((s) => RATING_SCORE[s.rating!])),
    leaks: avg(sy.map((s) => s.leaks)),
    urgency: avg(sy.map((s) => s.urgency)),
    confidence: avg(sy.map((s) => s.confidence)),
  }
}

export function buildReport(
  kind: ReportKind,
  ref: Date,
  data: { sessions: SessionLog[]; symptoms: SymptomLog[]; nextGoal: string },
  today: Date = new Date(),
): Report {
  const period = kind === 'week' ? weekPeriod(ref) : monthPeriod(ref)
  const prevPeriod = kind === 'week' ? weekPeriod(ref, -1) : monthPeriod(ref, -1)
  const all = workouts(data.sessions)
  const since = all.length ? new Date(all.map((s) => s.startedAt).sort()[0]) : undefined
  const stats = periodStats(data.sessions, data.symptoms, period, today, since)
  const previous = periodStats(data.sessions, data.symptoms, prevPeriod, today, since)
  const noun = kind === 'week' ? 'last week' : 'last month'

  const improved: string[] = []
  const watch: string[] = []
  if (stats.tensionMinutes > previous.tensionMinutes && previous.tensionMinutes > 0)
    improved.push(`Time under tension up ${Math.round(((stats.tensionMinutes - previous.tensionMinutes) / previous.tensionMinutes) * 100)}% on ${noun}.`)
  if (stats.longestHold > previous.longestHold && previous.longestHold > 0) improved.push(`Longest hold grew from ${previous.longestHold}s to ${stats.longestHold}s.`)
  if (stats.consistency > previous.consistency && previous.sessions > 0) improved.push(`Consistency rose to ${stats.consistency}% (from ${previous.consistency}%).`)
  if (stats.leaks != null && previous.leaks != null && stats.leaks < previous.leaks - 0.3)
    improved.push(`Leak score down from ${previous.leaks.toFixed(1)} to ${stats.leaks.toFixed(1)}.`)
  if (stats.confidence != null && previous.confidence != null && stats.confidence > previous.confidence + 0.3)
    improved.push(`Confidence up from ${previous.confidence.toFixed(1)} to ${stats.confidence.toFixed(1)}.`)
  if (stats.sessions > 0 && previous.sessions === 0) improved.push(`You trained ${stats.sessions} time${stats.sessions === 1 ? '' : 's'}. A fresh start.`)

  if (stats.discomfort > 0) watch.push(`Discomfort flagged in ${stats.discomfort} session${stats.discomfort === 1 ? '' : 's'}.`)
  if (previous.sessions > 0 && stats.consistency < previous.consistency - 15) watch.push(`Consistency dipped to ${stats.consistency}%.`)
  if (stats.urgency != null && previous.urgency != null && stats.urgency > previous.urgency + 1) watch.push('Urgency scores rose. Note it in your journal.')

  const rangeLabel =
    kind === 'week'
      ? `${fmt(period.start, { day: 'numeric', month: 'short' })} – ${fmt(period.end, { day: 'numeric', month: 'short', year: 'numeric' })}`
      : fmt(period.start, { month: 'long', year: 'numeric' })

  return {
    kind,
    period,
    title: kind === 'week' ? 'Weekly summary' : 'Monthly summary',
    rangeLabel,
    stats,
    previous,
    improved,
    watch,
    nextGoal: data.nextGoal,
  }
}

/** CSV of every session (one row per session). */
export function sessionsCsv(sessions: SessionLog[]): string {
  const cols = [
    'started_at',
    'ended_at',
    'kind',
    'program',
    'level',
    'deload',
    'completed',
    'rating',
    'discomfort',
    'duration_s',
    'tension_s',
    'longest_hold_s',
    'flicks',
    'contractions',
    'score',
    'notes',
  ]
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = [...sessions]
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((s) =>
      [
        s.startedAt,
        s.endedAt,
        s.kind ?? 'workout',
        s.programName,
        s.level + 1,
        s.deload,
        s.completed,
        s.rating ?? '',
        s.discomfort,
        s.durationSeconds,
        s.tensionSeconds,
        s.longestHoldSeconds,
        s.flicks,
        s.contractions,
        s.score ?? '',
        s.notes ?? '',
      ]
        .map(esc)
        .join(','),
    )
  return [cols.join(','), ...rows].join('\n')
}

export function symptomsCsv(symptoms: SymptomLog[], customName?: string): string {
  const head = ['date', 'leaks', 'urgency', 'confidence', customName ? customName : 'custom', 'note']
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [head.map(esc).join(','), ...symptoms.map((s) => [s.date, s.leaks, s.urgency, s.confidence, s.custom ?? '', s.note ?? ''].map(esc).join(','))].join('\n')
}
