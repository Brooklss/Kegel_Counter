import { motion, useReducedMotion } from 'framer-motion'
import { useId } from 'react'
import { Card, CountUp, Icon } from '@/components/ui'
import { FLAME_LABEL, type FlameTier, type Quest, type RankInfo, type StreakStatus } from '@/domain/game'
import { addDays, startOfWeek } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { formatLeft } from './useGame'

const FLAME_COLORS: Record<FlameTier, [string, string]> = {
  out: ['#6b7280', '#9ca3af'],
  spark: ['#f59e0b', '#fde68a'],
  flame: ['#ea580c', '#fbbf24'],
  blaze: ['#dc2626', '#fb923c'],
  inferno: ['#9333ea', '#f472b6'],
  legend: ['#14b8a6', '#a78bfa'],
}

/** Animated flame whose colour and size grow with the streak. */
export function Flame({ tier, size = 48, className }: { tier: FlameTier; size?: number; className?: string }) {
  const id = useId()
  const reduce = useReducedMotion()
  const [a, b] = FLAME_COLORS[tier]
  const lit = tier !== 'out'
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={cx('shrink-0 overflow-visible', className)}
      aria-hidden="true"
      style={{ filter: lit ? `drop-shadow(0 0 ${size / 5}px ${a}88)` : undefined, transformOrigin: '50% 90%' }}
      animate={lit && !reduce ? { scaleY: [1, 1.06, 0.98, 1.04, 1], rotate: [0, -2, 1.5, -1, 0] } : undefined}
      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <linearGradient id={`${id}-o`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <path
        d="M24 3c2 7 10 11 12 20 2.2 9.6-4.6 21-12 21S9.8 37.6 12 28c1-4.4 3.6-6.6 5-10 .6 3 2 5 4 6-1-8 1-15 3-21Z"
        fill={`url(#${id}-o)`}
        opacity={lit ? 1 : 0.45}
      />
      {lit && <path d="M24 24c1.4 3.6 6 5.4 6 10.4 0 3.8-2.8 6.6-6 6.6s-6-2.8-6-6.6c0-3 1.8-4.4 3-6.4.6 1.6 1.6 2.4 2.6 2.8-.4-2.4-.2-4.6.4-6.8Z" fill="#fff7d6" opacity="0.85" />}
    </motion.svg>
  )
}

/** Hexagon badge with the player level. */
export function RankBadge({ level, size = 52 }: { level: number; size?: number }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" className="shrink-0" role="img" aria-label={`Level ${level}`}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-a)" />
          <stop offset="1" stopColor="var(--accent-b)" />
        </linearGradient>
      </defs>
      <path d="M26 2 47 14v24L26 50 5 38V14Z" fill={`url(#${id}-g)`} />
      <path d="M26 7 42.5 16.5v19L26 45 9.5 35.5v-19Z" fill="var(--bg)" opacity="0.35" />
      <text x="26" y="31.5" textAnchor="middle" fontSize={level >= 100 ? 14 : 18} fontWeight="700" fill="#fff" fontFamily="var(--font-sans)">
        {level}
      </text>
    </svg>
  )
}

export function XpBar({ progress, className, from }: { progress: number; className?: string; from?: number }) {
  return (
    <div className={cx('h-2.5 rounded-full bg-line overflow-hidden', className)}>
      <motion.div
        className="h-full rounded-full bg-accent-gradient shadow-[0_0_12px_var(--accent-a)]"
        initial={{ width: `${Math.max(2, (from ?? 0) * 100)}%` }}
        animate={{ width: `${Math.max(2, progress * 100)}%` }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
      />
    </div>
  )
}

/** Rank, title and progress to the next level. */
export function RankCard({ rank, className }: { rank: RankInfo; className?: string }) {
  return (
    <Card className={cx('flex items-center gap-4', className)}>
      <RankBadge level={rank.level} />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <div className="font-display text-xl leading-none">{rank.title}</div>
          <div className="text-xs text-ink-3 tabular">
            <CountUp value={rank.xp} /> XP
          </div>
        </div>
        <XpBar progress={rank.progress} className="mt-2.5" />
        <div className="text-xs text-ink-3 mt-1.5 tabular">
          {rank.span - rank.into} XP to level {rank.level + 1}
          {rank.nextTitle && rank.nextTitleAt === rank.level + 1 ? ` · unlocks ${rank.nextTitle}` : ''}
        </div>
      </div>
    </Card>
  )
}

/** The streak, its flame tier, the next milestone and today's risk. */
export function StreakCard({ streak, className }: { streak: StreakStatus; className?: string }) {
  const { target, prev } = streak.milestone
  const pct = (streak.current - prev) / (target - prev)
  const urgent = streak.atRisk && streak.msLeft < 6 * 3600_000
  return (
    <Card className={cx('relative overflow-hidden', urgent && 'border-warn/50', className)}>
      {streak.current > 0 && (
        <div
          className="absolute -right-10 -top-10 size-36 rounded-full blur-2xl opacity-25"
          style={{ background: `radial-gradient(${FLAME_COLORS[streak.tier][0]}, transparent 70%)` }}
          aria-hidden="true"
        />
      )}
      <div className="relative flex items-center gap-3">
        <Flame tier={streak.tier} size={46} />
        <div className="min-w-0">
          <div className="font-display text-[2.1rem] leading-none tabular">
            <CountUp value={streak.current} />
            <span className="text-sm text-ink-3 font-sans ml-1">{streak.current === 1 ? 'day' : 'days'}</span>
          </div>
          <div className="text-xs font-medium mt-1" style={{ color: streak.current ? FLAME_COLORS[streak.tier][0] : undefined }}>
            {FLAME_LABEL[streak.tier]}
          </div>
        </div>
      </div>
      <div className="relative mt-3">
        <div className="flex justify-between text-[0.7rem] text-ink-3 tabular">
          <span>{target - streak.current} to go</span>
          <span>{target}-day badge</span>
        </div>
        <div className="h-1.5 rounded-full bg-line mt-1 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg, ${FLAME_COLORS[streak.tier === 'out' ? 'spark' : streak.tier].join(',')})` }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(4, pct * 100)}%` }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      </div>
      <div className={cx('relative text-xs mt-2.5 flex items-center gap-1.5', urgent ? 'text-warn' : 'text-ink-3')}>
        {streak.trainedToday ? (
          <>
            <Icon name="check" size={14} className="text-good" /> Safe for today
          </>
        ) : streak.atRisk ? (
          <>
            <Icon name="bell" size={14} className="shrink-0" /> <span className="whitespace-nowrap">{formatLeft(streak.msLeft)} left</span>
          </>
        ) : (
          <>
            <Icon name="flame" size={14} /> Train today to light it
          </>
        )}
        {streak.freezeAvailable && streak.current > 0 && (
          <span className="ml-auto inline-flex items-center gap-1 text-[#7dd3fc]" title="One missed day a week won't break your streak">
            <Icon name="snow" size={13} /> 1
          </span>
        )}
      </div>
    </Card>
  )
}

/** Banner on Today when the streak is about to break. */
export function StreakRiskBanner({ streak, onStart }: { streak: StreakStatus; onStart: () => void }) {
  if (!streak.atRisk) return null
  return (
    <motion.button
      type="button"
      onClick={onStart}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4 w-full flex items-center gap-3 rounded-[var(--radius-card)] border border-warn/40 bg-warn/10 px-4 py-3 text-left"
    >
      <Flame tier={streak.tier} size={30} />
      <span className="flex-1 text-sm">
        <span className="font-medium">Keep your {streak.current}-day streak alive.</span>{' '}
        <span className="text-ink-2">It ends in {formatLeft(streak.msLeft)}.</span>
      </span>
      <Icon name="arrowRight" size={18} className="text-warn" />
    </motion.button>
  )
}

/** This week's quests with progress and XP rewards. */
export function QuestsCard({ quests, now = new Date() }: { quests: Quest[]; now?: Date }) {
  const reset = addDays(startOfWeek(now), 7)
  const days = Math.max(1, Math.ceil((reset.getTime() - now.getTime()) / 86_400_000))
  const done = quests.filter((q) => q.done).length
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium">
          <Icon name="target" size={18} className="text-accent" /> Weekly quests
        </div>
        <span className="text-xs text-ink-3 tabular">
          {done}/{quests.length} · resets in {days}d
        </span>
      </div>
      <ul className="mt-3 grid gap-3 lg:grid-cols-3 lg:gap-6">
        {quests.map((q) => (
          <li key={q.id}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className={cx('flex items-center gap-2', q.done ? 'text-ink' : 'text-ink-2')}>
                {q.done ? <Icon name="check" size={16} className="text-good shrink-0" /> : <span className="size-4 rounded-full border border-line shrink-0" />}
                {q.title}
              </span>
              <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold tabular', q.done ? 'bg-good/15 text-good' : 'bg-surface-2 text-ink-3')}>
                +{q.reward} XP
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-line mt-1.5 overflow-hidden">
              <motion.div
                className={cx('h-full rounded-full', q.done ? 'bg-good' : 'bg-accent-gradient')}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(3, (q.progress / q.goal) * 100)}%` }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <div className="text-[0.7rem] text-ink-3 mt-1 tabular">
              {q.progress} / {q.goal}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** One-shot burst of confetti, skipped with reduced motion. */
export function Confetti({ count = 36 }: { count?: number }) {
  const reduce = useReducedMotion()
  if (reduce) return null
  const colors = ['var(--accent-a)', 'var(--accent-b)', '#fbbf24', '#f472b6', '#34d399']
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4
        const dist = 140 + Math.random() * 180
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-[28%] block rounded-sm"
            style={{ width: 6 + (i % 3) * 2, height: 10 + (i % 2) * 4, background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist + 260, opacity: 0, rotate: 360 + Math.random() * 360, scale: 1 }}
            transition={{ duration: 1.6 + Math.random() * 0.8, ease: [0.2, 0.7, 0.4, 1] }}
          />
        )
      })}
    </div>
  )
}
