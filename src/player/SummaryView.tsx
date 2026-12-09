import { AccountBadge } from '@/components/AccountBadge'
import { motion } from 'framer-motion'
import { useMemo } from 'react'
import { Confetti, Flame, RankBadge, XpBar } from '@/components/game/GameUI'
import { gameSnapshot } from '@/components/game/useGame'
import { Link } from 'react-router'
import { AchievementGlyph, ACHIEVEMENT_BY_ID } from '@/components/AchievementBadge'
import { Button, Card, CountUp, Stat } from '@/components/ui'
import type { RateResult } from '@/data/actions'
import { store, useSettings } from '@/data/store'
import { describeChange } from '@/domain/engine'
import type { PlayerResult } from './usePlayer'

export function SummaryView({ sessionId, result, rate, onDone }: { sessionId: string; result: PlayerResult; rate: RateResult; onDone: () => void }) {
  const { discreet } = useSettings()
  const reward = useMemo(() => {
    const state = store.get()
    const after = gameSnapshot(state)
    const before = gameSnapshot({ ...state, sessions: state.sessions.filter((x) => x.id !== sessionId) })
    return {
      gained: Math.max(0, after.rank.xp - before.rank.xp),
      items: after.ledger.bySession.get(sessionId)?.items ?? [],
      questsDone: after.quests.filter((q) => q.done && !before.quests.find((b) => b.id === q.id)?.done),
      before: before.rank,
      after: after.rank,
      levelUp: after.rank.level > before.rank.level,
      rankUp: after.rank.title !== before.rank.title,
      streakBefore: before.streak.current,
      streak: after.streak,
    }
  }, [sessionId])
  const streakGrew = reward.streak.current > reward.streakBefore
  const fmtMin = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="flex justify-end pt-3 -mx-2">
        <AccountBadge />
      </div>
      {(reward.gained > 0 || streakGrew) && <Confetti count={reward.levelUp ? 60 : 36} />}
      <div className="pt-2 pb-5 text-center">
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="mx-auto mb-4 w-fit"
        >
          {streakGrew ? <Flame tier={reward.streak.tier} size={84} /> : <div className="size-20 rounded-full bg-accent-gradient opacity-90 shadow-[0_0_60px_-10px_var(--accent-b)]" />}
        </motion.div>
        <h1 className="font-display text-[2.2rem] leading-tight">{streakGrew ? `Day ${reward.streak.current} streak!` : 'Well done'}</h1>
        <p className="text-ink-2 mt-2">{describeChange(rate.outcome)}</p>
      </div>

      {reward.gained > 0 && (
        <Card className="mb-4 relative overflow-hidden">
          <div className="flex items-center gap-4">
            <RankBadge level={reward.after.level} size={56} />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between">
                <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 14 }} className="font-display text-3xl text-accent">
                  +<CountUp value={reward.gained} /> XP
                </motion.div>
                <span className="text-xs text-ink-3">{reward.after.title}</span>
              </div>
              <XpBar progress={reward.after.progress} from={reward.levelUp ? 0 : reward.before.progress} className="mt-2" />
              <div className="text-xs text-ink-3 mt-1.5 tabular">{reward.after.span - reward.after.into} XP to level {reward.after.level + 1}</div>
            </div>
          </div>
          {reward.levelUp && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="mt-4 rounded-2xl bg-accent-gradient px-4 py-3 text-on-accent text-center font-semibold"
            >
              {reward.rankUp ? `New rank: ${reward.after.title}!` : `Level up! You're now level ${reward.after.level}`}
            </motion.div>
          )}
          <ul className="mt-4 grid gap-1 text-sm">
            {reward.items.map((it, i) => (
              <motion.li
                key={it.label}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
                className="flex justify-between text-ink-2"
              >
                <span>{it.label}</span>
                <span className="tabular text-ink">{it.xp ? `+${it.xp}` : ''}</span>
              </motion.li>
            ))}
            {reward.questsDone.map((q, i) => (
              <motion.li
                key={q.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + (reward.items.length + i) * 0.08 }}
                className="flex justify-between text-good"
              >
                <span>Quest done: {q.title}</span>
                <span className="tabular">+{q.reward}</span>
              </motion.li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="grid grid-cols-3 gap-3">
        <Stat label="Time" value={result.durationSeconds / 60} decimals={1} unit="min" />
        <Stat label="Under tension" value={result.tensionSeconds} unit="s" />
        <Stat label="Longest hold" value={result.longestHoldSeconds} unit="s" />
      </Card>

      {rate.outcome.suggestPhysio && (
        <Card className="mt-4 border-warn/40">
          <h2 className="font-medium">You've flagged discomfort twice this week</h2>
          <p className="text-sm text-ink-2 mt-1.5">
            That's worth checking with a doctor or a men's pelvic-health physiotherapist. Discomfort can mean the muscles are tight rather than weak, and more
            squeezing can make that worse.
            {rate.switchedTo && (
              <>
                {' '}
                We've switched you to <strong className="text-ink">{rate.switchedTo.name}</strong>, which focuses on reverse Kegels and relaxation, in the meantime.
              </>
            )}
          </p>
          <Link to="/report/physio" className="inline-block mt-3 text-sm text-accent underline underline-offset-4">
            Prepare a report for your doctor or physio
          </Link>
        </Card>
      )}

      {rate.newAchievements.length > 0 && (
        <div className="mt-6">
          <h2 className="text-[0.8rem] font-semibold tracking-[0.08em] uppercase text-ink-3 mb-3">New milestone</h2>
          <div className="grid gap-2.5">
            {rate.newAchievements.map((id, i) => {
              const a = ACHIEVEMENT_BY_ID[id]
              return (
                <motion.div
                  key={id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + i * 0.12 }}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-3"
                >
                  <AchievementGlyph glyph={a.glyph} size={44} />
                  <div>
                    <div className="font-medium">{a.title}</div>
                    <div className="text-sm text-ink-3">{a.description}</div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      {result.sets.length > 0 && (
        <details className="mt-6 text-sm text-ink-2">
          <summary className="cursor-pointer text-ink-3">Set details · {fmtMin(result.durationSeconds)}</summary>
          <ul className="mt-3 grid gap-1.5">
            {result.sets.map((s) => (
              <li key={`${s.blockIndex}-${s.setIndex}`} className="flex justify-between">
                <span>
                  {discreet ? `part ${s.blockIndex + 1}` : s.exerciseId.replace(/-/g, ' ')} · set {s.setIndex + 1}
                </span>
                <span className="tabular">
                  {s.completedReps}/{s.targetReps}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="mt-auto pt-8">
        <Button block size="lg" onClick={onDone}>
          Done
        </Button>
      </div>
    </motion.div>
  )
}
