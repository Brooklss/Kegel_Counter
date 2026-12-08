import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChartCard } from '@/components/charts/ChartCard'
import { BarSeries, TrendLine } from '@/components/charts/Charts'
import { MonthHeatmap, YearGrid } from '@/components/charts/Heatmaps'
import { Card, Icon, Page, PageHeader, SectionTitle, Segmented, Stat } from '@/components/ui'
import { currentPlan } from '@/data/actions'
import { useAppState } from '@/data/store'
import {
  addDays,
  baselineSeries,
  computeStreak,
  consistency,
  dailySeries,
  dayKey,
  inPeriod,
  monthGrid,
  monthlyTotals,
  monthPeriod,
  parseDay,
  totalsByDay,
  weekPeriod,
  workouts,
  yearGrid,
  type Period,
} from '@/domain/stats'
import type { SessionLog } from '@/domain/types'

type View = 'week' | 'month' | 'year'

const shortDate = (k: string) => parseDay(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const weekday = (k: string) => parseDay(k).toLocaleDateString(undefined, { weekday: 'short' })
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'short' }))

function periodFor(view: View, today: Date, offset = 0): Period {
  if (view === 'week') return weekPeriod(today, offset)
  if (view === 'month') return monthPeriod(today, offset)
  const end = addDays(today, offset * 365)
  return { start: addDays(end, -364), end }
}

function summarize(sessions: SessionLog[], p: Period, today: Date, since?: Date) {
  const ws = workouts(sessions).filter((s) => inPeriod(s.startedAt, p))
  return {
    sessions: ws.length,
    minutes: ws.reduce((a, s) => a + s.durationSeconds, 0) / 60,
    tension: ws.reduce((a, s) => a + s.tensionSeconds, 0) / 60,
    longest: ws.reduce((a, s) => Math.max(a, s.longestHoldSeconds), 0),
    consistency: Math.round(consistency(sessions, p, today, since) * 100),
  }
}

export default function ProgressPage() {
  const state = useAppState()
  const [view, setView] = useState<View>('week')
  const today = useMemo(() => new Date(), [])
  const todayKey = dayKey(today)
  const plan = currentPlan(state)
  const all = workouts(state.sessions)
  const firstSession = all.length ? new Date([...all].sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0].startedAt) : undefined

  const period = periodFor(view, today)
  const prev = periodFor(view, today, -1)
  const cur = summarize(state.sessions, period, today, firstSession)
  const before = summarize(state.sessions, prev, today, firstSession)
  const streak = computeStreak(state.sessions, today)
  const totals = useMemo(() => totalsByDay(state.sessions), [state.sessions])

  // Daily (week/month) or weekly (year) buckets for volume charts.
  const buckets = useMemo(() => {
    if (view !== 'year') {
      return dailySeries(state.sessions, period.start, period.end).map((d) => ({
        label: d.date,
        tension: Math.round((d.tensionSeconds / 60) * 10) / 10,
        flicks: d.flicks,
        sessions: d.sessions,
        hold: d.longestHold || null,
      }))
    }
    const out: Array<{ label: string; tension: number; flicks: number; sessions: number; hold: number | null }> = []
    for (let w = 51; w >= 0; w--) {
      const p = weekPeriod(today, -w)
      const ws = all.filter((s) => inPeriod(s.startedAt, p))
      out.push({
        label: dayKey(p.start),
        tension: Math.round((ws.reduce((a, s) => a + s.tensionSeconds, 0) / 60) * 10) / 10,
        flicks: ws.reduce((a, s) => a + s.flicks, 0),
        sessions: ws.length,
        hold: ws.reduce((a, s) => Math.max(a, s.longestHoldSeconds), 0) || null,
      })
    }
    return out
  }, [view, state.sessions])

  const holds = buckets.filter((b) => b.hold != null)

  const consistencySeries = useMemo(() => {
    const weeks = view === 'year' ? 52 : 12
    return Array.from({ length: weeks }, (_, i) => {
      const p = weekPeriod(today, -(weeks - 1 - i))
      return { label: dayKey(p.start), pct: firstSession && p.end >= firstSession ? Math.round(consistency(state.sessions, p, today, firstSession) * 100) : null }
    }).filter((x) => x.pct != null)
  }, [view, state.sessions])

  const levels = all
    .filter((s) => s.programId === state.program.programId)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .slice(-90)
    .map((s) => ({ label: dayKey(s.startedAt), level: s.level + 1 }))

  const baselines = baselineSeries(state.baselines)
  const months = monthlyTotals(state.sessions, today.getFullYear()).map((m) => ({ label: MONTHS[m.month], sessions: m.sessions, minutes: Math.round(m.minutes) }))
  const xFmt = view === 'week' ? weekday : view === 'year' ? (k: string) => parseDay(k).toLocaleDateString(undefined, { month: 'short' }) : shortDate
  const periodLabel = view === 'week' ? 'vs last week' : view === 'month' ? 'vs last month' : 'vs previous year'

  return (
    <Page size="wide">
      <PageHeader
        title="Progress"
        subtitle={`${all.length} session${all.length === 1 ? '' : 's'} logged · level ${plan.level + 1}`}
        action={
          <Link to="/reports" className="text-sm text-accent flex items-center gap-1.5 h-11 px-2">
            <Icon name="file" size={18} /> Reports
          </Link>
        }
      />
      <Segmented
        label="Time range"
        value={view}
        onChange={setView}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'year', label: 'Year' },
        ]}
      />

      <Card className="grid grid-cols-2 sm:grid-cols-4 gap-5 mt-4">
        <Stat label="Sessions" value={cur.sessions} delta={{ value: cur.sessions - before.sessions }} />
        <Stat label="Under tension" value={cur.tension} decimals={1} unit="min" delta={{ value: Math.round((cur.tension - before.tension) * 10) / 10, suffix: ' min' }} />
        <Stat label="Consistency" value={cur.consistency} unit="%" delta={{ value: cur.consistency - before.consistency, suffix: ' pts' }} />
        <Stat label="Longest hold" value={cur.longest} unit="s" delta={{ value: cur.longest - before.longest, suffix: 's' }} />
        <p className="col-span-full text-xs text-ink-3 -mt-2">Changes {periodLabel}</p>
      </Card>

      {view === 'week' && (
        <div className="grid grid-cols-2 gap-3 mt-3">
          <Card>
            <div className="text-xs text-ink-3 flex items-center gap-1.5">
              <Icon name="flame" size={16} /> Current streak
            </div>
            <div className="font-display text-3xl mt-2">{streak.current} days</div>
            <div className="text-xs text-ink-3 mt-1">Best: {streak.best} days</div>
          </Card>
          <Card>
            <div className="text-xs text-ink-3 flex items-center gap-1.5">
              <Icon name="snow" size={16} /> Freeze day
            </div>
            <div className="font-display text-3xl mt-2">{streak.freezeAvailable ? 'Ready' : 'Used'}</div>
            <div className="text-xs text-ink-3 mt-1">One missed day a week won't break your streak.</div>
          </Card>
        </div>
      )}

      {view === 'month' && (
        <Card className="mt-3">
          <h3 className="font-medium mb-3">{today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
          <MonthHeatmap grid={monthGrid(today)} totals={totals} target={plan.params.sessionsPerDay} frozen={streak.frozen} today={todayKey} />
        </Card>
      )}

      {view === 'year' && (
        <>
          <Card className="mt-3">
            <h3 className="font-medium mb-3">Past 12 months</h3>
            <YearGrid cols={yearGrid(today)} totals={totals} target={plan.params.sessionsPerDay} />
          </Card>
          <div className="mt-3">
            <ChartCard
              title={`Sessions per month, ${today.getFullYear()}`}
              rows={months.some((m) => m.sessions) ? months : []}
              columns={[
                { key: 'label', label: 'Month' },
                { key: 'sessions', label: 'Sessions' },
                { key: 'minutes', label: 'Minutes' },
              ]}
            >
              <BarSeries data={months} x="label" y="sessions" unit="sessions" />
            </ChartCard>
          </div>
        </>
      )}

      <SectionTitle>Trends</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        <ChartCard
          title="Time under tension"
          subtitle={view === 'year' ? 'Minutes per week' : 'Minutes per day'}
          rows={buckets.some((b) => b.tension) ? buckets : []}
          columns={[
            { key: 'label', label: view === 'year' ? 'Week of' : 'Day', format: (v) => shortDate(String(v)) },
            { key: 'tension', label: 'Minutes' },
          ]}
        >
          <BarSeries data={buckets} x="label" y="tension" unit="min" xFormat={xFmt} labelFormat={shortDate} />
        </ChartCard>

        <ChartCard
          title="Longest hold"
          subtitle={view === 'year' ? 'Best per week, seconds' : 'Best per day, seconds'}
          rows={holds}
          columns={[
            { key: 'label', label: 'Date', format: (v) => shortDate(String(v)) },
            { key: 'hold', label: 'Seconds' },
          ]}
        >
          <TrendLine data={holds} x="label" y="hold" unit="s" xFormat={xFmt} labelFormat={shortDate} color="var(--chart-2)" />
        </ChartCard>

        <ChartCard
          title="Quick flicks"
          subtitle={view === 'year' ? 'Completed per week' : 'Completed per day'}
          rows={buckets.some((b) => b.flicks) ? buckets : []}
          columns={[
            { key: 'label', label: view === 'year' ? 'Week of' : 'Day', format: (v) => shortDate(String(v)) },
            { key: 'flicks', label: 'Flicks' },
          ]}
        >
          <BarSeries data={buckets} x="label" y="flicks" unit="flicks" xFormat={xFmt} labelFormat={shortDate} color="var(--chart-3)" />
        </ChartCard>

        <ChartCard
          title="Consistency"
          subtitle="Share of days trained, per week"
          rows={consistencySeries}
          columns={[
            { key: 'label', label: 'Week of', format: (v) => shortDate(String(v)) },
            { key: 'pct', label: '%' },
          ]}
        >
          <TrendLine data={consistencySeries} x="label" y="pct" unit="%" xFormat={shortDate} labelFormat={(k) => `Week of ${shortDate(k)}`} yDomain={[0, 100]} />
        </ChartCard>

        <ChartCard
          title="Level"
          subtitle="Your level in the current program, per session"
          rows={levels}
          columns={[
            { key: 'label', label: 'Date', format: (v) => shortDate(String(v)) },
            { key: 'level', label: 'Level' },
          ]}
        >
          <TrendLine data={levels} x="label" y="level" step xFormat={shortDate} labelFormat={shortDate} color="var(--chart-2)" yDomain={[1, 'auto']} />
        </ChartCard>

        <ChartCard
          title="Baseline: longest hold"
          subtitle="Re-test every 4 weeks"
          rows={baselines}
          empty="Take the baseline test to start tracking this."
          columns={[
            { key: 'date', label: 'Date', format: (v) => shortDate(String(v)) },
            { key: 'hold', label: 'Hold (s)' },
            { key: 'flicks', label: 'Flicks / 10s' },
          ]}
        >
          <TrendLine data={baselines} x="date" y="hold" unit="s" xFormat={shortDate} labelFormat={shortDate} />
        </ChartCard>

        <ChartCard
          title="Baseline: flicks in 10 seconds"
          rows={baselines}
          empty="Take the baseline test to start tracking this."
          columns={[
            { key: 'date', label: 'Date', format: (v) => shortDate(String(v)) },
            { key: 'flicks', label: 'Flicks / 10s' },
          ]}
        >
          <TrendLine data={baselines} x="date" y="flicks" unit="flicks" xFormat={shortDate} labelFormat={shortDate} color="var(--chart-3)" />
        </ChartCard>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-6">
        <Link to="/baseline" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2">
          <Icon name="target" className="text-accent" />
          <div className="font-medium mt-2">Baseline test</div>
        </Link>
        <Link to="/achievements" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2">
          <Icon name="trophy" className="text-accent" />
          <div className="font-medium mt-2">Milestones</div>
        </Link>
      </div>
    </Page>
  )
}
