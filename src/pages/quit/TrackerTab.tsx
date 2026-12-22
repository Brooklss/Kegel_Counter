import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Badge, Button, Card, CountUp, Icon, IconButton, SectionTitle, Toggle } from '@/components/ui'
import { saveCheckIn } from '@/data/recovery'
import {
  checkInFor,
  checkInStreak,
  cleanDayTotals,
  cleanStreak,
  isRiskyNow,
  MILESTONE_NOTE,
  monthCells,
  nextQuitMilestone,
  recoveryBadges,
  recoveryXp,
  urges,
  type RecoveryState,
} from '@/domain/recovery'
import { dayKey, pad2 } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { quitCopy } from './labels'

const MOODS = [
  { v: 1, label: 'Rough' },
  { v: 2, label: 'Low' },
  { v: 3, label: 'Okay' },
  { v: 4, label: 'Good' },
  { v: 5, label: 'Great' },
]

const URGE_LEVELS = [
  { v: 0, label: 'None' },
  { v: 1, label: 'Mild' },
  { v: 2, label: 'Strong' },
]

export function TrackerTab({
  recovery,
  discreet,
  onOpenUrge,
  onOpenSlip,
  onGoPlan,
}: {
  recovery: RecoveryState
  discreet: boolean
  onOpenUrge: () => void
  onOpenSlip: () => void
  onGoPlan: () => void
}) {
  const navigate = useNavigate()
  const copy = quitCopy(discreet)
  const [now, setNow] = useState(() => new Date())
  const [monthOffset, setMonthOffset] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const streak = cleanStreak(recovery, now)
  const secs = Math.floor((streak.ms % 60_000) / 1000)
  const milestone = nextQuitMilestone(streak.days)
  const milestonePct = Math.min(100, Math.max(3, ((streak.days - milestone.prev) / Math.max(1, milestone.target - milestone.prev)) * 100))
  const goalPct = Math.min(100, Math.max(2, (streak.days / Math.max(1, recovery.targetDays)) * 100))
  const totals = cleanDayTotals(recovery, now)
  const urgeCount = urges(recovery).length
  const xp = recoveryXp(recovery, now)
  const badges = useMemo(() => recoveryBadges(recovery, now), [recovery, now])

  const risky = isRiskyNow(recovery, now)

  // Check-in state for today
  const todayKey = dayKey(now)
  const todayCheckIn = checkInFor(recovery, todayKey)
  const ciStreak = checkInStreak(recovery, now)
  const [editingCi, setEditingCi] = useState(false)
  const [mood, setMood] = useState(todayCheckIn?.mood ?? 4)
  const [urge, setUrge] = useState(todayCheckIn?.urge ?? 0)
  const [pledged, setPledged] = useState(todayCheckIn?.pledged ?? true)

  useEffect(() => {
    if (editingCi) return
    if (todayCheckIn) {
      setMood(todayCheckIn.mood)
      setUrge(todayCheckIn.urge)
      setPledged(todayCheckIn.pledged)
    } else {
      setMood(4)
      setUrge(0)
      setPledged(true)
    }
  }, [todayCheckIn, editingCi])

  // Monthly calendar
  const monthRef = useMemo(() => new Date(now.getFullYear(), now.getMonth() + monthOffset, 1), [now, monthOffset])
  const cells = useMemo(() => monthCells(recovery, monthRef, now), [recovery, monthRef, now])

  const milestoneNote = MILESTONE_NOTE[milestone.prev]
  const reasonPreview = recovery.reasons[0]

  return (
    <>
      {risky && (
        <Card className="mb-3 border-warn/40 flex items-start gap-3 py-4">
          <Icon name="bell" className="text-warn shrink-0 mt-0.5" />
          <p className="text-sm text-ink-2">
            <span className="font-medium text-ink">Heads up: this is your risky time of day.</span>{' '}
            {recovery.plans[0] ? `Your plan: when ${recovery.plans[0].when}, then ${recovery.plans[0].then}.` : 'Leave your phone in another room, or do something with other people.'}
          </p>
        </Card>
      )}
      <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-4 lg:items-start">
        {/* Hero streak card */}
        <Card tone="accent" className="relative overflow-hidden p-6 lg:p-8">
          <div className="absolute -right-16 -top-16 size-56 rounded-full bg-accent-gradient opacity-30 blur-2xl" aria-hidden="true" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{copy.goalLabel(recovery.goal)}</Badge>
              <Badge tone="good">{xp.total} XP</Badge>
              {streak.days >= recovery.targetDays && <Badge tone="good">Target reached!</Badge>}
            </div>

            <div className="mt-5 flex items-baseline gap-2.5">
              <span className="font-display text-[3.5rem] leading-none tabular">
                <CountUp value={streak.days} />
              </span>
              <span className="text-lg text-ink-2">{streak.days === 1 ? 'day' : 'days'}</span>
              <span className="ml-auto font-mono text-sm text-ink-2 tabular">
                {pad2(streak.hours)}:{pad2(streak.minutes)}:{pad2(secs)}
              </span>
            </div>

            {milestoneNote && <p className="text-xs text-ink-2 mt-2">{milestoneNote}</p>}

            {/* Next milestone & Target goal bars */}
            <div className="mt-5 grid gap-3">
              <div>
                <div className="flex justify-between text-xs text-ink-3 tabular">
                  <span>Next milestone: {milestone.target}d</span>
                  <span>{Math.max(0, milestone.target - streak.days)}d to go</span>
                </div>
                <div className="h-1.5 rounded-full bg-line mt-1 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-accent-gradient"
                    initial={{ width: 0 }}
                    animate={{ width: `${milestonePct}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs text-ink-3 tabular">
                  <span>Goal: {recovery.targetDays} days</span>
                  <span>{Math.min(100, Math.round((streak.days / Math.max(1, recovery.targetDays)) * 100))}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-line mt-1 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-good"
                    initial={{ width: 0 }}
                    animate={{ width: `${goalPct}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            </div>

            {/* Stats row */}
            <dl className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-line/70 text-center">
              <div>
                <dt className="text-[0.7rem] text-ink-3">Best streak</dt>
                <dd className="font-display text-xl tabular mt-0.5">{streak.bestDays}d</dd>
              </div>
              <div>
                <dt className="text-[0.7rem] text-ink-3">{copy.cleanDays}</dt>
                <dd className="font-display text-xl tabular mt-0.5">
                  {totals.clean}/{totals.tracked}
                </dd>
              </div>
              <div>
                <dt className="text-[0.7rem] text-ink-3 first-letter:uppercase">{copy.urgesPlural}</dt>
                <dd className="font-display text-xl tabular mt-0.5">{urgeCount}</dd>
              </div>
            </dl>

            <Button className="mt-5" block size="lg" onClick={() => navigate('/quit/sos')}>
              <Icon name="shield" size={18} /> {copy.sosLabel}
            </Button>

            <div className="grid grid-cols-2 gap-2 mt-2.5">
              <Button variant="secondary" size="sm" onClick={onOpenUrge}>
                <Icon name="check" size={16} /> Beat {copy.urgeNoun}
              </Button>
              <Button variant="ghost" size="sm" onClick={onOpenSlip}>
                Log {copy.slipNoun}
              </Button>
            </div>
          </div>
        </Card>

        {/* Right column: Check-in + Anchor */}
        <div className="grid gap-3 mt-3 lg:mt-0">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-medium">Daily check-in</h3>
                <p className="text-xs text-ink-3 mt-0.5">
                  {ciStreak > 0 ? `${ciStreak}-day check-in streak` : 'One quick check-in a day (+5 XP)'}
                </p>
              </div>
              {todayCheckIn && !editingCi && <Badge tone="good">Done today</Badge>}
            </div>

            {todayCheckIn && !editingCi ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
                <div className="text-ink-2">
                  Mood <strong className="text-ink">{MOODS.find((m) => m.v === todayCheckIn.mood)?.label}</strong> ·{' '}
                  {copy.urgeTitle} <strong className="text-ink">{URGE_LEVELS.find((u) => u.v === todayCheckIn.urge)?.label}</strong>
                  {todayCheckIn.pledged ? ' · Pledged' : ''}
                </div>
                <button type="button" onClick={() => setEditingCi(true)} className="text-xs text-accent">
                  Edit
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3">
                <div>
                  <div className="text-xs text-ink-3 mb-1.5">How do you feel today?</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {MOODS.map((m) => (
                      <button
                        key={m.v}
                        type="button"
                        onClick={() => setMood(m.v)}
                        className={cx(
                          'h-9 rounded-xl border text-xs font-medium transition-colors',
                          mood === m.v ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3 hover:text-ink-2',
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-3 mb-1.5">{copy.urgeTitle} level</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {URGE_LEVELS.map((u) => (
                      <button
                        key={u.v}
                        type="button"
                        onClick={() => setUrge(u.v)}
                        className={cx(
                          'h-9 rounded-xl border text-xs font-medium transition-colors',
                          urge === u.v ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3 hover:text-ink-2',
                        )}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border-t border-line/60">
                  <Toggle
                    label={discreet ? 'Today’s commitment' : 'Today’s pledge'}
                    description={discreet ? 'I commit to staying focused today.' : 'I commit to staying clean today.'}
                    checked={pledged}
                    onChange={setPledged}
                  />
                </div>
                <Button
                  size="md"
                  onClick={() => {
                    saveCheckIn({ mood, urge, pledged }, todayKey)
                    setEditingCi(false)
                  }}
                >
                  {todayCheckIn ? 'Update check-in' : 'Check in (+5 XP)'}
                </Button>
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3">Your anchor</div>
              <button type="button" onClick={onGoPlan} className="text-xs text-accent">
                Edit plan
              </button>
            </div>
            {reasonPreview || recovery.letter ? (
              <div className="mt-2.5 text-sm text-ink-2 grid gap-1.5">
                {reasonPreview && !discreet && <p className="text-ink font-medium">“{reasonPreview}”</p>}
                {recovery.letter ? (
                  <p className="line-clamp-3 text-xs text-ink-3">{recovery.letter}</p>
                ) : (
                  <p className="text-xs text-ink-3">Add a short letter to yourself in Plan to read in weak moments.</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-ink-3 mt-2">
                Add your reasons and your plan in the <strong className="text-ink">Plan</strong> tab.
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Monthly calendar */}
      <SectionTitle
        action={
          <div className="flex items-center gap-1">
            <IconButton label="Previous month" className="size-8" onClick={() => setMonthOffset((o) => o - 1)}>
              <Icon name="chevronLeft" size={16} />
            </IconButton>
            <span className="text-xs text-ink-2 min-w-28 text-center">
              {monthRef.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </span>
            <IconButton
              label="Next month"
              className="size-8 disabled:opacity-30"
              disabled={monthOffset >= 0}
              onClick={() => setMonthOffset((o) => Math.min(0, o + 1))}
            >
              <Icon name="chevronRight" size={16} />
            </IconButton>
          </div>
        }
      >
        {discreet ? 'Calendar' : 'Clean calendar'}
      </SectionTitle>
      <Card>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[0.65rem] text-ink-3 mb-2">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((c, i) => {
            if (!c) return <span key={i} className="aspect-square" />
            return (
              <div
                key={c.key}
                title={c.key}
                className={cx(
                  'aspect-square rounded-xl grid place-items-center text-xs tabular border',
                  c.state === 'clean' && 'bg-good/15 border-good/40 text-good font-medium',
                  c.state === 'slip' && 'bg-warn/15 border-warn/50 text-warn font-medium',
                  c.state === 'today' && 'bg-surface-2 border-accent text-ink font-semibold',
                  (c.state === 'before' || c.state === 'future') && 'border-transparent text-ink-3/50',
                )}
              >
                {c.day}
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-4 mt-4 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-good" /> {copy.cleanDay}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-warn" /> {copy.slipTitle}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-accent" /> Today
          </span>
        </div>
      </Card>

      {/* Recovery badges */}
      <SectionTitle
        action={
          <span className="text-xs text-ink-3 tabular">
            {badges.filter((b) => b.earned).length}/{badges.length}
          </span>
        }
      >
        Milestones
      </SectionTitle>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {badges.map((b) => (
          <Card key={b.id} className={cx('p-3.5 text-center', !b.earned && 'opacity-45 bg-transparent')}>
            <div className={cx('mx-auto size-9 rounded-full grid place-items-center', b.earned ? 'bg-accent-gradient text-on-accent' : 'bg-surface-2 text-ink-3')}>
              <Icon name={b.earned ? 'check' : 'target'} size={17} />
            </div>
            <div className="text-sm font-medium mt-2.5">{b.title}</div>
            <div className="text-xs text-ink-3 mt-0.5">{copy.badge(b.body)}</div>
          </Card>
        ))}
      </div>
    </>
  )
}
