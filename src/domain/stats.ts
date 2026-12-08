import { TRAINING } from '@/config/training'
import type { BaselineTest, SessionLog, SymptomLog } from './types'

// Pure statistics over the user's logs. All "days" are local calendar days.

const DAY = 86_400_000

export const pad2 = (n: number) => String(n).padStart(2, '0')

export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Monday of the week containing d. */
export function startOfWeek(d: Date): Date {
  const x = startOfDay(d)
  const dow = (x.getDay() + 6) % 7
  return addDays(x, -dow)
}

export const weekKey = (d: Date) => dayKey(startOfWeek(d))

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY)
}

export const workouts = (sessions: SessionLog[]) => sessions.filter((s) => (s.kind ?? 'workout') === 'workout')

export interface DayTotals {
  date: string
  sessions: number
  minutes: number
  tensionSeconds: number
  longestHold: number
  flicks: number
}

export function totalsByDay(sessions: SessionLog[]): Map<string, DayTotals> {
  const map = new Map<string, DayTotals>()
  for (const s of workouts(sessions)) {
    const k = dayKey(s.startedAt)
    const t = map.get(k) ?? { date: k, sessions: 0, minutes: 0, tensionSeconds: 0, longestHold: 0, flicks: 0 }
    t.sessions += 1
    t.minutes += s.durationSeconds / 60
    t.tensionSeconds += s.tensionSeconds
    t.longestHold = Math.max(t.longestHold, s.longestHoldSeconds)
    t.flicks += s.flicks
    map.set(k, t)
  }
  return map
}

export function dailySeries(sessions: SessionLog[], from: Date, to: Date): DayTotals[] {
  const map = totalsByDay(sessions)
  const out: DayTotals[] = []
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) {
    const k = dayKey(d)
    out.push(map.get(k) ?? { date: k, sessions: 0, minutes: 0, tensionSeconds: 0, longestHold: 0, flicks: 0 })
  }
  return out
}

// ── Streaks with freeze days ───────────────────────────────────────────────

export interface StreakInfo {
  /** Consecutive trained days (freeze days keep the streak alive but don't add to it). */
  current: number
  best: number
  /** Day keys that were covered by a freeze in the current streak. */
  frozen: string[]
  /** Whether this week's freeze is still unused. */
  freezeAvailable: boolean
  trainedToday: boolean
}

export function computeStreak(sessions: SessionLog[], today: Date = new Date()): StreakInfo {
  const trained = new Set(totalsByDay(sessions).keys())
  const todayKey = dayKey(today)
  const trainedToday = trained.has(todayKey)
  const perWeek = TRAINING.freezeDaysPerWeek
  if (trained.size === 0) return { current: 0, best: 0, frozen: [], freezeAvailable: true, trainedToday: false }

  const first = parseDay([...trained].sort()[0])

  // Best streak: scan forward through history.
  const usedFwd = new Map<string, number>()
  let run = 0
  let best = 0
  for (let d = first; d <= startOfDay(today); d = addDays(d, 1)) {
    const k = dayKey(d)
    if (trained.has(k)) {
      run += 1
      best = Math.max(best, run)
    } else if (k === todayKey) {
      // today isn't over yet
    } else {
      const wk = weekKey(d)
      const used = usedFwd.get(wk) ?? 0
      if (run > 0 && used < perWeek) {
        usedFwd.set(wk, used + 1)
      } else {
        run = 0
      }
    }
  }

  // Current streak: walk back from today (or yesterday if today isn't trained yet).
  const usedBack = new Map<string, number>()
  let current = 0
  let frozen: string[] = []
  let cursor = trainedToday ? startOfDay(today) : addDays(today, -1)
  while (cursor >= first) {
    const k = dayKey(cursor)
    if (trained.has(k)) {
      current += 1
    } else {
      const wk = weekKey(cursor)
      const used = usedBack.get(wk) ?? 0
      if (used < perWeek) {
        usedBack.set(wk, used + 1)
        frozen.push(k)
      } else break
    }
    cursor = addDays(cursor, -1)
  }
  // Drop freezes that sit before the earliest trained day of the streak.
  if (current > 0) {
    let earliest = ''
    for (let d = trainedToday ? startOfDay(today) : addDays(today, -1), n = 0; n < current; d = addDays(d, -1)) {
      if (trained.has(dayKey(d))) {
        earliest = dayKey(d)
        n++
      }
    }
    frozen = frozen.filter((k) => k > earliest)
  } else frozen = []

  const thisWeek = weekKey(today)
  const usedThisWeek = frozen.filter((k) => weekKey(parseDay(k)) === thisWeek).length
  return { current, best: Math.max(best, current), frozen, freezeAvailable: usedThisWeek < perWeek, trainedToday }
}

// ── Periods & consistency ──────────────────────────────────────────────────

export interface Period {
  start: Date
  /** Inclusive last day. */
  end: Date
}

export function weekPeriod(ref: Date, offset = 0): Period {
  const start = addDays(startOfWeek(ref), offset * 7)
  return { start, end: addDays(start, 6) }
}

export function monthPeriod(ref: Date, offset = 0): Period {
  const start = new Date(ref.getFullYear(), ref.getMonth() + offset, 1)
  return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 0) }
}

export function inPeriod(iso: string, p: Period): boolean {
  const k = dayKey(iso)
  return k >= dayKey(p.start) && k <= dayKey(p.end)
}

/** Share of days (up to today, and not before the first-ever session) with at least one session. */
export function consistency(sessions: SessionLog[], p: Period, today: Date = new Date(), since?: Date): number {
  const days = new Set(workouts(sessions).filter((s) => inPeriod(s.startedAt, p)).map((s) => dayKey(s.startedAt)))
  const start = since && since > p.start ? startOfDay(since) : p.start
  const end = today < p.end ? startOfDay(today) : p.end
  const total = daysBetween(start, end) + 1
  if (total <= 0) return 0
  return Math.min(1, days.size / total)
}

// ── Grids for Month / Year views ───────────────────────────────────────────

/** Calendar for a month: rows are weeks (Mon–Sun), null for padding days. */
export function monthGrid(ref: Date): Array<Array<string | null>> {
  const { start, end } = monthPeriod(ref)
  const rows: Array<Array<string | null>> = []
  let row: Array<string | null> = Array((start.getDay() + 6) % 7).fill(null)
  for (let d = start; d <= end; d = addDays(d, 1)) {
    row.push(dayKey(d))
    if (row.length === 7) {
      rows.push(row)
      row = []
    }
  }
  if (row.length) rows.push([...row, ...Array(7 - row.length).fill(null)])
  return rows
}

/** GitHub-style grid: columns are weeks (Mon–Sun) ending this week, 53 columns. */
export function yearGrid(today: Date = new Date(), weeks = 53): Array<Array<string | null>> {
  const lastWeek = startOfWeek(today)
  const firstWeek = addDays(lastWeek, -(weeks - 1) * 7)
  const cols: Array<Array<string | null>> = []
  for (let w = 0; w < weeks; w++) {
    const col: Array<string | null> = []
    for (let i = 0; i < 7; i++) {
      const d = addDays(firstWeek, w * 7 + i)
      col.push(d > today ? null : dayKey(d))
    }
    cols.push(col)
  }
  return cols
}

export function monthlyTotals(sessions: SessionLog[], year: number): Array<{ month: number; sessions: number; minutes: number; tensionMinutes: number }> {
  const out = Array.from({ length: 12 }, (_, month) => ({ month, sessions: 0, minutes: 0, tensionMinutes: 0 }))
  for (const s of workouts(sessions)) {
    const d = new Date(s.startedAt)
    if (d.getFullYear() !== year) continue
    const m = out[d.getMonth()]
    m.sessions += 1
    m.minutes += s.durationSeconds / 60
    m.tensionMinutes += s.tensionSeconds / 60
  }
  return out
}

/** 0–4 intensity bucket for heatmaps, based on sessions in a day vs. the daily target. */
export function heatLevel(sessionsThatDay: number, target: number): 0 | 1 | 2 | 3 | 4 {
  if (sessionsThatDay <= 0) return 0
  const r = sessionsThatDay / Math.max(1, target)
  if (r < 0.5) return 1
  if (r < 1) return 2
  if (r < 1.5) return 3
  return 4
}

// ── Correlation: symptoms vs training ──────────────────────────────────────

export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length)
  if (n < 3) return null
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let dx = 0
  let dy = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    dx += (xs[i] - mx) ** 2
    dy += (ys[i] - my) ** 2
  }
  if (dx === 0 || dy === 0) return null
  return num / Math.sqrt(dx * dy)
}

export interface WeeklyPoint {
  week: string
  tensionMinutes: number
  sessions: number
  leaks: number | null
  urgency: number | null
  confidence: number | null
  custom: number | null
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export function weeklySeries(sessions: SessionLog[], symptoms: SymptomLog[], today: Date = new Date(), weeks = 12): WeeklyPoint[] {
  const out: WeeklyPoint[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const p = weekPeriod(today, -i)
    const ws = workouts(sessions).filter((s) => inPeriod(s.startedAt, p))
    const sy = symptoms.filter((s) => s.date >= dayKey(p.start) && s.date <= dayKey(p.end))
    out.push({
      week: dayKey(p.start),
      tensionMinutes: ws.reduce((a, s) => a + s.tensionSeconds, 0) / 60,
      sessions: ws.length,
      leaks: avg(sy.map((s) => s.leaks)),
      urgency: avg(sy.map((s) => s.urgency)),
      confidence: avg(sy.map((s) => s.confidence)),
      custom: avg(sy.filter((s) => s.custom != null).map((s) => s.custom!)),
    })
  }
  return out
}

export interface Insight {
  title: string
  body: string
  r?: number
}

/** Plain-language insights relating training volume to symptoms. Needs a few weeks of both. */
export function symptomInsights(points: WeeklyPoint[]): Insight[] {
  const insights: Insight[] = []
  const metric = (key: 'leaks' | 'urgency' | 'confidence', name: string, lowerIsBetter: boolean) => {
    const pts = points.filter((p) => p[key] != null && p.sessions > 0)
    if (pts.length < 4) return
    const r = pearson(
      pts.map((p) => p.tensionMinutes),
      pts.map((p) => p[key]!),
    )
    if (r == null || Math.abs(r) < 0.3) return
    const helpful = lowerIsBetter ? r < 0 : r > 0
    const strength = Math.abs(r) > 0.6 ? 'clearly' : 'tend to'
    insights.push({
      title: helpful ? `More training, ${lowerIsBetter ? (name === 'leaks' ? 'fewer' : 'less') : 'more'} ${name}` : `Watch your ${name}`,
      body: helpful
        ? `In weeks you train more, your ${name} scores ${strength} ${lowerIsBetter ? 'drop' : 'rise'}.`
        : `In weeks you train more, your ${name} scores ${strength} ${lowerIsBetter ? 'rise' : 'drop'}. If this continues, mention it to a pelvic-floor physio.`,
      r,
    })
  }
  metric('leaks', 'leaks', true)
  metric('urgency', 'urgency', true)
  metric('confidence', 'confidence', false)

  const withLeaks = points.filter((p) => p.leaks != null)
  if (withLeaks.length >= 4) {
    const firstAvg = avg(withLeaks.slice(0, 2).map((p) => p.leaks!))!
    const lastAvg = avg(withLeaks.slice(-2).map((p) => p.leaks!))!
    const change = lastAvg - firstAvg
    if (Math.abs(change) >= 0.5)
      insights.push({
        title: change < 0 ? 'Leaks trending down' : 'Leaks trending up',
        body: `Your average leak score went from ${firstAvg.toFixed(1)} to ${lastAvg.toFixed(1)} over the period shown.`,
      })
  }
  return insights
}

// ── Baselines ──────────────────────────────────────────────────────────────

export function baselineSeries(baselines: BaselineTest[]) {
  return [...baselines]
    .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    .map((b) => ({ date: dayKey(b.takenAt), hold: b.longestHoldSeconds, flicks: b.flicksIn10s }))
}
