import { AccountBadge } from '@/components/AccountBadge'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Icon, IconButton } from '@/components/ui'
import { currentPlan } from '@/data/actions'
import { useAppState } from '@/data/store'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import { periodStats } from '@/domain/report'
import { dayKey, parseDay, weekPeriod, workouts } from '@/domain/stats'

const fmt = (d: Date | string) => (typeof d === 'string' ? parseDay(d) : d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const one = (v: number | null) => (v == null ? '–' : v.toFixed(1))

/** A plain, printable summary to bring to a doctor, urologist or pelvic-health physiotherapist. */
export default function PhysioReportPage() {
  const state = useAppState()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const now = new Date()
  const plan = currentPlan(state)
  const all = workouts(state.sessions)
  const since = all.length ? new Date(all.map((s) => s.startedAt).sort()[0]) : undefined
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const p = weekPeriod(now, -(7 - i))
    return { start: p.start, ...periodStats(state.sessions, p, now, since) }
  })
  const from = weeks[0].start
  const discomfort = all.filter((s) => s.discomfort && new Date(s.startedAt) >= from).sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  const notes = all.filter((s) => s.notes && new Date(s.startedAt) >= from).slice(-10)
  const baselines = [...state.baselines].sort((a, b) => a.takenAt.localeCompare(b.takenAt))

  return (
    <div className="min-h-dvh bg-bg">
      <div className="no-print mx-auto max-w-3xl px-5 pt-safe flex items-center justify-between h-16">
        <IconButton label="Back" onClick={() => navigate(-1)}>
          <Icon name="chevronLeft" />
        </IconButton>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => window.print()}>
            <Icon name="download" size={16} /> Print / save PDF
          </Button>
          <AccountBadge />
        </div>
      </div>

      <article className="print-sheet mx-auto max-w-3xl bg-surface border border-line rounded-[var(--radius-card)] p-6 sm:p-10 mb-10 text-[0.95rem]">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-ink-3">Men's pelvic-floor training summary</p>
            <h1 className="font-display text-3xl mt-1">
              {name ? name : <span className="no-print text-ink-3">Your name (optional)</span>}
            </h1>
            <label className="no-print block mt-2">
              <span className="sr-only">Name on report</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Type a name to show on the report"
                className="bg-surface-2 border border-line rounded-xl h-9 px-3 text-sm w-72 max-w-full"
              />
            </label>
          </div>
          <div className="text-sm text-ink-2 text-right">
            <div>
              {fmt(from)} – {fmt(now)}
            </div>
            <div className="text-ink-3">Generated {fmt(now)}</div>
          </div>
        </header>

        <section className="mt-6 grid sm:grid-cols-2 gap-6">
          <div>
            <h2 className="font-semibold">Current program</h2>
            <dl className="mt-2 grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-ink-3">Program</dt>
              <dd>{plan.program.name}</dd>
              <dt className="text-ink-3">Level</dt>
              <dd>
                {plan.level + 1}
                {plan.recovery ? ' (recovery session)' : plan.deload ? ' (deload week)' : ''}
              </dd>
              <dt className="text-ink-3">Hold / release</dt>
              <dd>
                {plan.params.holdSeconds}s / {Math.round(plan.params.holdSeconds * plan.params.restRatio)}s
              </dd>
              <dt className="text-ink-3">Reps × sets</dt>
              <dd>
                {plan.params.reps} × {plan.params.sets}
              </dd>
              <dt className="text-ink-3">Quick flicks</dt>
              <dd>{plan.params.flicks} per set</dd>
              <dt className="text-ink-3">Sessions / day</dt>
              <dd>{plan.params.sessionsPerDay}</dd>
            </dl>
          </div>
          <div>
            <h2 className="font-semibold">Session content</h2>
            <ul className="mt-2 text-sm grid gap-0.5">
              {plan.workout.blocks.map((b) => (
                <li key={b.index}>
                  {EXERCISE_BY_ID[b.exerciseId].name}: {b.sets > 1 ? `${b.sets} × ` : ''}
                  {b.repsPerSet}
                  {b.holdSeconds ? `, up to ${b.holdSeconds}s hold` : ''}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="font-semibold">Last 8 weeks</h2>
          <div className="overflow-x-auto">
            <table className="w-full mt-2 text-sm tabular">
              <thead className="text-left text-ink-3">
                <tr className="border-b border-line">
                  <th className="py-1.5 font-medium">Week of</th>
                  <th className="font-medium">Sessions</th>
                  <th className="font-medium">Days</th>
                  <th className="font-medium">Tension (min)</th>
                  <th className="font-medium">Longest hold</th>
                  <th className="font-medium">Control flicks</th>
                  <th className="font-medium">Completed</th>
                  <th className="font-medium">Avg effort</th>
                  <th className="font-medium">Discomfort</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr key={dayKey(w.start)} className="border-b border-line">
                    <td className="py-1.5">{w.start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</td>
                    <td>{w.sessions}</td>
                    <td>{w.activeDays}/7</td>
                    <td>{w.tensionMinutes}</td>
                    <td>{w.longestHold ? `${w.longestHold}s` : '–'}</td>
                    <td>{w.flicks || '–'}</td>
                    <td>{w.sessions ? `${w.completed}/${w.sessions}` : '–'}</td>
                    <td>{one(w.avgDifficulty)}</td>
                    <td>{w.discomfort || '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-3 mt-2">Avg effort is the mean post-session rating: 1 easy, 2 normal, 3 hard, 4 too hard/fatigued. Completed = sessions where every prescribed rep was done.</p>
        </section>

        <section className="mt-8">
          <h2 className="font-semibold">Baseline tests</h2>
          {baselines.length ? (
            <table className="w-full mt-2 text-sm tabular max-w-md">
              <thead className="text-left text-ink-3">
                <tr className="border-b border-line">
                  <th className="py-1.5 font-medium">Date</th>
                  <th className="font-medium">Longest comfortable hold</th>
                  <th className="font-medium">Quick flicks in 10s</th>
                </tr>
              </thead>
              <tbody>
                {baselines.map((b) => (
                  <tr key={b.id} className="border-b border-line">
                    <td className="py-1.5">{fmt(new Date(b.takenAt))}</td>
                    <td>{b.longestHoldSeconds}s</td>
                    <td>{b.flicksIn10s}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-ink-2 mt-1">None recorded.</p>
          )}
        </section>

        <section className="mt-8 grid sm:grid-cols-2 gap-6">
          <div>
            <h2 className="font-semibold">Discomfort reported</h2>
            {discomfort.length ? (
              <ul className="mt-2 text-sm grid gap-1">
                {discomfort.map((s) => (
                  <li key={s.id}>
                    {fmt(new Date(s.startedAt))}: level {s.level + 1}, rated “{s.rating ?? 'unrated'}”{s.notes ? `. ${s.notes}` : ''}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2 mt-1">None in this period.</p>
            )}
          </div>
          <div>
            <h2 className="font-semibold">Session notes</h2>
            {notes.length ? (
              <ul className="mt-2 text-sm grid gap-1">
                {notes.map((s) => (
                  <li key={s.id}>
                    {fmt(new Date(s.startedAt))}: {s.notes}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2 mt-1">None.</p>
            )}
          </div>
        </section>

        <footer className="mt-10 pt-4 border-t border-line text-xs text-ink-3">
          Self-reported data from a home exercise app. Not a clinical assessment. Hold and flick counts reflect the user's own perception of contraction.
        </footer>
      </article>
    </div>
  )
}
