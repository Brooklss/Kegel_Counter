import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChartCard } from '@/components/charts/ChartCard'
import { BarSeries, TrendLine } from '@/components/charts/Charts'
import { MonthHeatmap, YearGrid } from '@/components/charts/Heatmaps'
import { Badge, Button, Card, Icon, Page, PageHeader, SectionTitle, Segmented, Sheet, Stat, Toggle } from '@/components/ui'
import { currentPlan, deleteSession, rateSession, updateSession } from '@/data/actions'
import { RATING_LABEL } from '@/domain/engine'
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
import type { Rating, SessionLog } from '@/domain/types'
import { cx } from '@/lib/cx'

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
  const [todayKey, setTodayKey] = useState(() => dayKey(new Date()))
  const today = useMemo(() => parseDay(todayKey), [todayKey])
  useEffect(() => {
    const syncDay = () => {
      const k = dayKey(new Date())
      if (k !== todayKey) setTodayKey(k)
    }
    const id = setInterval(syncDay, 60_000)
    document.addEventListener('visibilitychange', syncDay)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', syncDay)
    }
  }, [todayKey])
  const [showAllSessions, setShowAllSessions] = useState(false)
  const [editing, setEditing] = useState<SessionLog | null>(null)
  const [editRating, setEditRating] = useState<Rating | undefined>()
  const [editDiscomfort, setEditDiscomfort] = useState(false)
  const [editNotes, setEditNotes] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const plan = currentPlan(state, new Date())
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
  const recentSessions = useMemo(() => [...state.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)), [state.sessions])
  const visibleSessions = showAllSessions ? recentSessions : recentSessions.slice(0, 10)

  const openSession = (s: SessionLog) => {
    setEditing(s)
    setEditRating(s.rating)
    setEditDiscomfort(s.discomfort)
    setEditNotes(s.notes ?? '')
    setConfirmDelete(false)
  }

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
            <div className="font-display text-3xl mt-2">{streak.current} {streak.current === 1 ? 'day' : 'days'}</div>
            <div className="text-xs text-ink-3 mt-1">Best: {streak.best} {streak.best === 1 ? 'day' : 'days'}</div>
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
          <TrendLine data={levels} x="label" y="level" step xFormat={shortDate} labelFormat={shortDate} color="var(--chart-2)" yDomain={[1, Math.max(3, ...levels.map((l) => l.level + 1))]} />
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

      <SectionTitle
        action={
          recentSessions.length > 10 && (
            <button type="button" onClick={() => setShowAllSessions((v) => !v)} className="text-xs text-accent">
              {showAllSessions ? 'Show recent' : `Show all (${recentSessions.length})`}
            </button>
          )
        }
      >
        Session history
      </SectionTitle>
      {recentSessions.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-3">No sessions logged yet.</p>
        </Card>
      ) : (
        <div className="grid gap-2">
          {visibleSessions.map((s) => {
            const d = new Date(s.startedAt)
            const isRhythm = s.kind === 'rhythm'
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => openSession(s)}
                className="w-full text-left rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 hover:bg-surface-2 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-sm">
                      {state.settings.discreet ? (isRhythm ? 'Timing' : 'Session') : s.programName}
                    </span>
                    {!isRhythm && <Badge>Lv {s.level + 1}</Badge>}
                    {s.manual && <Badge>Manual</Badge>}
                    {s.deload && <Badge tone="warn">Deload</Badge>}
                    {s.discomfort && <Badge tone="warn">Discomfort</Badge>}
                    {!isRhythm && !s.rating && <Badge tone="accent">Unrated</Badge>}
                  </div>
                  <div className="text-xs text-ink-3 mt-1">
                    {d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                    {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {s.notes ? ` · ${s.notes}` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0 tabular">
                  <div className="text-sm font-medium">
                    {isRhythm ? `${s.score ?? 0}%` : `${Math.max(1, Math.round(s.durationSeconds / 60))} min`}
                  </div>
                  <div className="text-xs text-ink-3">
                    {isRhythm ? 'rhythm' : s.rating ? RATING_LABEL[s.rating] : s.completed ? 'complete' : 'partial'}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.kind === 'rhythm' ? 'Rhythm session' : 'Session details'}>
        {editing && (
          <>
            <p className="text-xs text-ink-3">
              {new Date(editing.startedAt).toLocaleString()} · {Math.round(editing.durationSeconds)}s ({editing.tensionSeconds}s tension)
            </p>
            {editing.kind !== 'rhythm' && (
              <>
                <div className="mt-4">
                  <div className="text-xs text-ink-3 mb-2">Effort rating</div>
                  <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Effort rating">
                    {(['easy', 'right', 'hard', 'failed'] as Rating[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        role="radio"
                        aria-checked={editRating === r}
                        onClick={() => setEditRating(r)}
                        className={cx(
                          'h-9 rounded-xl border text-xs font-medium capitalize',
                          editRating === r ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-2',
                        )}
                      >
                        {RATING_LABEL[r]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 rounded-2xl border border-line bg-surface px-4">
                  <Toggle checked={editDiscomfort} onChange={setEditDiscomfort} label="Discomfort or pain" />
                </div>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={2}
                  placeholder="Notes"
                  aria-label="Session notes"
                  className="mt-3 w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink placeholder:text-ink-3"
                />
              </>
            )}
            <div className="grid gap-2 mt-5">
              {editing.kind !== 'rhythm' && (
                <Button
                  onClick={() => {
                    if (!editing.rating && editRating) {
                      rateSession(editing.id, editRating, editDiscomfort, editNotes)
                    } else {
                      updateSession(editing.id, { rating: editRating, discomfort: editDiscomfort, notes: editNotes })
                    }
                    setEditing(null)
                  }}
                >
                  Save changes
                </Button>
              )}
              {confirmDelete ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    deleteSession(editing.id)
                    setEditing(null)
                  }}
                >
                  Confirm delete session
                </Button>
              ) : (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  Delete session
                </Button>
              )}
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Close
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}
