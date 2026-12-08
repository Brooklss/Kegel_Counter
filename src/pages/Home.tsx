import { motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router'
import { AccountBadge } from '@/components/AccountBadge'
import { Badge, Button, Card, CountUp, Icon, Page, SectionTitle } from '@/components/ui'
import { currentPlan, dismissSafetyNotice, getProgram, safetyNoticeActive } from '@/data/actions'
import { useAppState } from '@/data/store'
import { formatVariable, nextStep, retestDue, VARIABLE_LABEL } from '@/domain/engine'
import { dueReminder } from '@/domain/reminders'
import { computeStreak, dailySeries, dayKey, startOfWeek, addDays, workouts } from '@/domain/stats'
import type { ProgramState } from '@/domain/types'
import { cx } from '@/lib/cx'
import { TRAINING } from '@/config/training'

function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 5) return 'Good night'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function HomePage() {
  const state = useAppState()
  const navigate = useNavigate()
  const plan = currentPlan(state)
  const program = getProgram(state.program.programId, state)
  const streak = computeStreak(state.sessions)
  const today = dayKey(new Date())
  const todays = workouts(state.sessions).filter((s) => dayKey(s.startedAt) === today)
  const target = plan.params.sessionsPerDay
  const weekStart = startOfWeek(new Date())
  const week = dailySeries(state.sessions, weekStart, addDays(weekStart, 6))
  const maxMin = Math.max(5, ...week.map((d) => d.minutes))
  const reminder = state.settings.remindersEnabled ? dueReminder(state.settings.reminders, state.sessions) : null
  const lastBaseline = [...state.baselines].sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0]
  const showRetest = state.sessions.length >= 3 && retestDue(lastBaseline?.takenAt)
  const next = nextStep(program, plan.level)
  const mins = Math.max(1, Math.round(plan.workout.totalSeconds / 60))
  const toGo = Math.max(1, TRAINING.goodSessionsToProgress - state.program.goodStreak)

  return (
    <Page>
      <header className="pt-6 pb-6 flex items-start justify-between">
        <div>
          <p className="text-ink-3 text-sm">{greeting()}</p>
          <h1 className="font-display text-[2.1rem] leading-tight mt-0.5">
            {todays.length >= target ? 'All done today' : todays.length > 0 ? 'Keep it going' : 'Ready when you are'}
          </h1>
        </div>
        <AccountBadge className="mt-1" />
      </header>

      {safetyNoticeActive(state) && (
        <Card className="mb-4 border-warn/40">
          <div className="flex gap-3">
            <Icon name="heart" className="text-warn shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Consider seeing a doctor or pelvic-health physio</p>
              <p className="text-sm text-ink-2 mt-1">
                You've reported discomfort more than once this week. We've moved you to the Reset program (reverse Kegels and breathing). A specialist can check
                whether the muscles need strengthening or releasing.
              </p>
              <div className="flex gap-4 mt-3 text-sm">
                <Link to="/report/physio" className="text-accent underline underline-offset-4">
                  Clinician report
                </Link>
                <button type="button" className="text-ink-3" onClick={dismissSafetyNotice}>
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {reminder && todays.length < target && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="mb-4 flex items-center gap-3 py-3.5">
            <Icon name="bell" className="text-accent shrink-0" />
            <p className="text-sm flex-1">It's {reminder.time}: time for a short session.</p>
          </Card>
        </motion.div>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-4 lg:items-start">
      {/* Today's session */}
      <Card tone="accent" className="relative overflow-hidden p-6 lg:p-8">
        <div className="absolute -right-16 -top-16 size-56 rounded-full bg-accent-gradient opacity-30 blur-2xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex flex-wrap gap-2">
            <Badge tone="accent">Level {plan.level + 1}</Badge>
            {plan.recovery ? <Badge tone="warn">Recovery session</Badge> : plan.deload && <Badge tone="warn">Deload week</Badge>}
          </div>
          <h2 className="font-display text-[1.75rem] mt-3 leading-tight">{state.settings.discreet ? 'Daily session' : program.name}</h2>
          <p className="text-ink-2 text-sm mt-1">
            {mins} min · {formatVariable('holdSeconds', plan.params.holdSeconds)} rigidity holds · {plan.params.flicks} control flicks ·{' '}
            {plan.workout.contractions} contractions
          </p>
          {lastSessionNote(state.program.lastChange, plan.recovery) && <p className="text-xs text-ink-3 mt-2">{lastSessionNote(state.program.lastChange, plan.recovery)}</p>}
          <div className="flex items-center gap-1.5 mt-5" aria-label={`${todays.length} of ${target} sessions done today`}>
            {Array.from({ length: target }, (_, i) => (
              <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < todays.length ? 'bg-accent-gradient' : 'bg-line')} />
            ))}
          </div>
          <p className="text-xs text-ink-3 mt-2">
            {todays.length} of {target} today
          </p>
          <Button className="mt-5" block size="lg" onClick={() => navigate('/play')}>
            <Icon name="play" size={18} /> {todays.length >= target ? 'Extra session' : 'Start session'}
          </Button>
        </div>
      </Card>

      <div>
      {/* Streak + week */}
      <div className="grid grid-cols-2 gap-3 mt-3 lg:mt-0">
        <Card>
          <div className="flex items-center gap-2 text-ink-3 text-xs">
            <Icon name="flame" size={16} /> Streak
          </div>
          <div className="font-display text-[2.2rem] leading-none mt-2">
            <CountUp value={streak.current} />
            <span className="text-base text-ink-3 font-sans ml-1">{streak.current === 1 ? 'day' : 'days'}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs text-ink-3">
            <Icon name="snow" size={14} />
            {streak.freezeAvailable ? 'Freeze ready this week' : 'Freeze used this week'}
          </div>
        </Card>
        <Card>
          <div className="text-ink-3 text-xs">This week</div>
          <div className="flex items-end gap-1.5 h-16 mt-3" role="img" aria-label="Minutes trained each day this week">
            {week.map((d, i) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                <motion.div
                  className={cx('w-full rounded-md', d.sessions ? 'bg-accent-gradient' : streak.frozen.includes(d.date) ? 'bg-[#7dd3fc]/40' : 'bg-line')}
                  initial={{ height: 4 }}
                  animate={{ height: Math.max(4, (d.minutes / maxMin) * 52) }}
                  transition={{ delay: i * 0.04, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                />
                <span className={cx('text-[0.6rem]', d.date === today ? 'text-ink' : 'text-ink-3')}>{'MTWTFSS'[i]}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {next && (
        <Card className="mt-3 flex items-center gap-3">
          <Icon name="target" className="text-accent shrink-0" />
          <p className="text-sm text-ink-2">
            Next level: <span className="text-ink">{VARIABLE_LABEL[next.variable].toLowerCase()}</span> {formatVariable(next.variable, next.from)} →{' '}
            {formatVariable(next.variable, next.to)}
            {state.settings.autoProgress ? (toGo === 1 ? ' after your next clean, complete session.' : ` after ${toGo} more clean sessions.`) : '.'}
          </p>
        </Card>
      )}
      </div>
      </div>

      <SectionTitle>Explore</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {showRetest && <QuickLink to="/baseline" icon="target" title="Re-test" body="4 weeks since your last baseline" highlight />}
        <QuickLink to="/rhythm" icon="waves" title="Rhythm" body="Follow the line, test your timing" />
        <QuickLink to="/reports" icon="file" title="Reports" body="Weekly and monthly summaries" />
        <QuickLink to="/achievements" icon="trophy" title="Milestones" body={`${Object.keys(state.achievements).length} earned`} />
        {!showRetest && <QuickLink to="/baseline" icon="target" title="Baseline test" body="Measure your hold and speed" />}
      </div>
    </Page>
  )
}

/** One line explaining how today's prescription follows from the last session. */
function lastSessionNote(change: ProgramState['lastChange'], recovery: boolean): string | null {
  if (recovery) return 'Lighter recovery session with extra reverse Kegels, because your last session reported fatigue or discomfort.'
  if (!change) return null
  switch (change.kind) {
    case 'up':
      return change.variable ? `Stepped up from your last session: ${VARIABLE_LABEL[change.variable].toLowerCase()}.` : 'Stepped up from your last session.'
    case 'down':
      return 'Eased back one level after your last session.'
    case 'repeat':
      return 'Same prescription as your last session, to make every rep clean.'
    default:
      return null
  }
}

function QuickLink({ to, icon, title, body, highlight }: { to: string; icon: Parameters<typeof Icon>[0]['name']; title: string; body: string; highlight?: boolean }) {
  return (
    <Link
      to={to}
      className={cx(
        'rounded-[var(--radius-card)] border p-4 transition-colors hover:bg-surface-2 active:scale-[0.99]',
        highlight ? 'border-accent/50 bg-surface-2' : 'border-line bg-surface',
      )}
    >
      <Icon name={icon} className="text-accent" />
      <div className="font-medium mt-3">{title}</div>
      <div className="text-xs text-ink-3 mt-0.5">{body}</div>
    </Link>
  )
}
