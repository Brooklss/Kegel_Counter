import { motion } from 'framer-motion'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AccountBadge } from '@/components/AccountBadge'
import { Flame, QuestsCard, RankCard, StreakCard, StreakRiskBanner } from '@/components/game/GameUI'
import { useGame } from '@/components/game/useGame'
import { Badge, Button, Card, Icon, Page, SectionTitle, Sheet, Toggle } from '@/components/ui'
import { currentPlan, dismissSafetyNotice, getProgram, logManualSession, rateSession, safetyNoticeActive } from '@/data/actions'
import { useLocked, useRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
import { describeChange, formatVariable, levelAssessment, nextStep, RATING_LABEL, retestDue, VARIABLE_LABEL } from '@/domain/engine'
import { checkInFor, cleanStreak } from '@/domain/recovery'
import { dueReminder } from '@/domain/reminders'
import { computeStreak, dailySeries, dayKey, startOfWeek, addDays, workouts } from '@/domain/stats'
import type { ProgramState, Rating } from '@/domain/types'
import { cx } from '@/lib/cx'
import { TRAINING } from '@/config/training'
import { quitCopy } from './quit/labels'

const RATINGS: Array<{ value: Rating; label: string }> = [
  { value: 'easy', label: 'Easy' },
  { value: 'right', label: 'Normal' },
  { value: 'hard', label: 'Hard' },
  { value: 'failed', label: 'Too hard' },
]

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
  const game = useGame()
  const recovery = useRecovery()
  const locked = useLocked()
  const copy = quitCopy(state.settings.discreet)
  const quitStreak = recovery.enabled && !locked ? cleanStreak(recovery) : null
  const quitCheckedIn = recovery.enabled && !locked ? !!checkInFor(recovery, dayKey(new Date())) : false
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
  const assessment = levelAssessment(state.sessions, program.id, plan.level)
  const mins = Math.max(1, Math.round(plan.workout.totalSeconds / 60))
  const toGo = Math.max(1, TRAINING.goodSessionsToProgress - state.program.goodStreak)
  const unrated = [...workouts(state.sessions)].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).find((s) => !s.rating)
  const [rateTargetId, setRateTargetId] = useState<string | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [rating, setRating] = useState<Rating>('right')
  const [discomfort, setDiscomfort] = useState(false)
  const [notes, setNotes] = useState('')
  const [toast, setToast] = useState<string | null>(null)

  const summaryParts = [`${mins} min`]
  if (state.settings.discreet) {
    summaryParts.push(`${plan.workout.blocks.length} parts`)
  } else {
    const hasHold = plan.workout.blocks.some((b) => b.exerciseId === 'slow-holds' || b.exerciseId === 'pyramid' || b.exerciseId === 'endurance-ladder')
    const hasFlick = plan.workout.blocks.some((b) => b.exerciseId === 'quick-flicks' || b.exerciseId === 'pulses')
    if (hasHold) summaryParts.push(`${formatVariable('holdSeconds', plan.params.holdSeconds)} holds`)
    if (hasFlick) summaryParts.push(`${plan.params.flicks} flicks`)
    if (plan.workout.contractions > 0) summaryParts.push(`${plan.workout.contractions} contractions`)
    else summaryParts.push(`${plan.params.relaxReps} reverse Kegels`)
  }

  return (
    <Page>
      <header className="pt-6 pb-6 flex items-start justify-between">
        <div>
          <p className="text-ink-3 text-sm">{greeting()}</p>
          <h1 className="font-display text-[2.1rem] leading-tight mt-0.5">
            {todays.length >= target ? 'All done today' : todays.length > 0 ? 'Keep it going' : 'Ready when you are'}
          </h1>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span
            className="lg:hidden inline-flex items-center gap-1 rounded-full border border-line bg-surface pl-1.5 pr-3 h-10 text-sm font-semibold tabular"
            aria-label={`${game.streak.current}-day streak`}
          >
            <Flame tier={game.streak.tier} size={24} />
            {game.streak.current}
          </span>
          <AccountBadge />
        </div>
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

      {unrated && (
        <Card className="mb-4 flex items-center justify-between gap-3 py-3.5 border-accent/40">
          <p className="text-sm text-ink-2">
            Your last session wasn't rated yet, so your level hasn't updated.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setRating('right')
              setDiscomfort(false)
              setNotes(unrated.notes ?? '')
              setRateTargetId(unrated.id)
            }}
          >
            Rate now
          </Button>
        </Card>
      )}

      {toast && (
        <Card className="mb-4 flex items-center justify-between gap-3 py-3 border-accent/40">
          <p className="text-sm text-ink-2">{toast}</p>
          <button type="button" className="text-xs text-ink-3" onClick={() => setToast(null)}>
            Dismiss
          </button>
        </Card>
      )}

      <StreakRiskBanner streak={game.streak} onStart={() => navigate('/play')} />

      <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-4 lg:items-start">
      {/* Today's session */}
      <Card tone="accent" className="relative overflow-hidden p-6 lg:p-8">
        <div className="absolute -right-16 -top-16 size-56 rounded-full bg-accent-gradient opacity-30 blur-2xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex flex-wrap gap-2">
            <Badge tone="accent">Level {plan.level + 1}</Badge>
            {assessment.latest && (
              <Badge tone={assessment.latest === 'failed' ? 'warn' : assessment.latest === 'hard' ? 'default' : 'good'}>
                Felt {RATING_LABEL[assessment.latest]}
              </Badge>
            )}
            {plan.recovery ? <Badge tone="warn">Recovery session</Badge> : plan.deload && <Badge tone="warn">Deload week</Badge>}
          </div>
          <h2 className="font-display text-[1.75rem] mt-3 leading-tight">{state.settings.discreet ? 'Daily session' : program.name}</h2>
          <p className="text-ink-2 text-sm mt-1">{summaryParts.join(' · ')}</p>
          {lastSessionNote(state.program.lastChange, plan.recovery) && <p className="text-xs text-ink-3 mt-2">{lastSessionNote(state.program.lastChange, plan.recovery)}</p>}
          <div className="flex items-center gap-1.5 mt-5" aria-label={`${todays.length} of ${target} sessions done today`}>
            {Array.from({ length: target }, (_, i) => (
              <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < todays.length ? 'bg-accent-gradient' : 'bg-line')} />
            ))}
          </div>
          <p className="text-xs text-ink-3 mt-2 flex items-center justify-between gap-2">
            <span>
              {todays.length} of {target} today
            </span>
            {todays.length >= target ? (
              <span className="inline-flex items-center gap-1 text-good font-medium">
                <Icon name="check" size={13} /> Daily goal done
              </span>
            ) : (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold text-ink-2">Daily goal +30 XP</span>
            )}
          </p>
          <Button className="mt-5" block size="lg" onClick={() => navigate('/play')}>
            <Icon name="play" size={18} /> {todays.length >= target ? 'Extra session' : 'Start session'}
          </Button>
          <button
            type="button"
            onClick={() => {
              setRating('right')
              setDiscomfort(false)
              setNotes('')
              setLogOpen(true)
            }}
            className="w-full text-center text-xs text-ink-3 hover:text-ink-2 mt-3 py-1"
          >
            Trained without the timer? Log completed session
          </button>
        </div>
      </Card>

      <div>
      <RankCard rank={game.rank} className="mt-3 lg:mt-0" />

      {/* Streak + week */}
      <div className="grid grid-cols-2 gap-3 mt-3">
        <StreakCard streak={game.streak} />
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
        <Card className="mt-3 flex items-start gap-3">
          <Icon name="target" className="text-accent shrink-0 mt-0.5" />
          <div className="text-sm text-ink-2">
            <p>
              Next level: <span className="text-ink">{VARIABLE_LABEL[next.variable].toLowerCase()}</span> {formatVariable(next.variable, next.from)} →{' '}
              {formatVariable(next.variable, next.to)}
              {state.settings.autoProgress ? (toGo === 1 ? ' when rated Easy or Normal.' : ` after ${toGo} more Easy/Normal sessions.`) : '.'}
            </p>
            <p className="text-xs text-ink-3 mt-1">{assessment.summary}</p>
          </div>
        </Card>
      )}
      </div>
      </div>

      <div className="mt-3 lg:mt-4">
        <QuestsCard quests={game.quests} />
      </div>

      {quitStreak && (
        <Card className="mt-3 lg:mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <Link to="/quit" className="flex items-center gap-3.5 min-w-0 flex-1">
            <span className="size-11 rounded-2xl bg-surface-2 border border-line grid place-items-center text-accent shrink-0">
              <Icon name="shield" size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{copy.streakNoun}</span>
                <Badge tone="accent">{quitStreak.days} {quitStreak.days === 1 ? 'day' : 'days'}</Badge>
                {quitCheckedIn ? <Badge tone="good">Checked in</Badge> : <Badge>Check-in ready</Badge>}
              </div>
              <p className="text-xs text-ink-3 mt-1 truncate">
                {copy.goalLabel(recovery.goal)} · goal {recovery.targetDays} days · +{game.recovery.total} XP
              </p>
            </div>
          </Link>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="secondary" onClick={() => navigate('/quit')}>
              Open
            </Button>
            <Button size="sm" onClick={() => navigate('/quit/sos')}>
              {copy.sosShort}
            </Button>
          </div>
        </Card>
      )}

      <SectionTitle>Explore</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {showRetest && <QuickLink to="/baseline" icon="target" title="Re-test" body="4 weeks since your last baseline" highlight />}
        {/* Start-stop is masturbation practice with sensual reading: hidden for the no-masturbation goal. */}
        {!(recovery.enabled && recovery.goal === 'porn-mo') && (
          <QuickLink
            to="/practice"
            icon="compass"
            title={state.settings.discreet ? 'Pacing' : 'Start-Stop'}
            body={state.settings.discreet ? 'Warm-up, pacing & reading' : 'Stamina trainer, warm-up & reads'}
          />
        )}
        <QuickLink to="/rhythm" icon="waves" title="Rhythm" body="Follow the line, test your timing" />
        <QuickLink to="/reports" icon="file" title="Reports" body="Weekly and monthly summaries" />
        <QuickLink to="/achievements" icon="trophy" title="Milestones" body={`${Object.keys(state.achievements).length} earned`} />
        {!recovery.enabled && (
          <QuickLink
            to="/quit"
            icon="shield"
            title={copy.title}
            body={state.settings.discreet ? 'Daily focus & habit tracker' : 'Clean streak, SOS & battle plan'}
          />
        )}
        {!showRetest && <QuickLink to="/baseline" icon="target" title="Baseline test" body="Measure your hold and speed" />}
      </div>

      <Sheet
        open={logOpen || !!rateTargetId}
        onClose={() => {
          setLogOpen(false)
          setRateTargetId(null)
        }}
        title={rateTargetId ? 'Rate last session' : 'Log completed session'}
      >
        <p className="text-sm text-ink-2 mb-4">
          {rateTargetId ? 'Choose how that session felt to update your next prescription.' : `Log today's ${state.settings.discreet ? 'session' : program.name} workout (level ${plan.level + 1}).`}
        </p>
        <div role="radiogroup" aria-label="Difficulty" className="grid grid-cols-2 gap-2">
          {RATINGS.map((r) => (
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={rating === r.value}
              onClick={() => setRating(r.value)}
              className={cx(
                'h-11 rounded-xl border text-sm font-medium transition-colors',
                rating === r.value ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line bg-surface text-ink-2 hover:bg-surface-2',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-line bg-surface px-4">
          <Toggle checked={discomfort} onChange={setDiscomfort} label="Any discomfort or pain?" />
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Optional note"
          aria-label="Session note"
          className="mt-3 w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink placeholder:text-ink-3"
        />
        <div className="grid gap-2 mt-5">
          <Button
            onClick={() => {
              if (rateTargetId) {
                const res = rateSession(rateTargetId, rating, discomfort, notes)
                setToast(describeChange(res.outcome))
                setRateTargetId(null)
              } else {
                const { rate } = logManualSession({ rating, discomfort, notes })
                setToast(describeChange(rate.outcome))
                setLogOpen(false)
              }
            }}
          >
            Save
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setLogOpen(false)
              setRateTargetId(null)
            }}
          >
            Cancel
          </Button>
        </div>
      </Sheet>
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
