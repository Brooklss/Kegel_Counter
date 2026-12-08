import { AccountBadge } from '@/components/AccountBadge'
import { motion } from 'framer-motion'
import { Link } from 'react-router'
import { AchievementGlyph, ACHIEVEMENT_BY_ID } from '@/components/AchievementBadge'
import { Button, Card, Stat } from '@/components/ui'
import type { RateResult } from '@/data/actions'
import { useSettings } from '@/data/store'
import { describeChange } from '@/domain/engine'
import type { PlayerResult } from './usePlayer'

export function SummaryView({ result, rate, onDone }: { result: PlayerResult; rate: RateResult; onDone: () => void }) {
  const { discreet } = useSettings()
  const fmtMin = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="flex justify-end pt-3 -mx-2">
        <AccountBadge />
      </div>
      <div className="pt-2 pb-6 text-center">
        <div className="mx-auto mb-6 size-20 rounded-full bg-accent-gradient opacity-90 blur-[1px] shadow-[0_0_60px_-10px_var(--accent-b)]" />
        <h1 className="font-display text-[2.2rem] leading-tight">Well done</h1>
        <p className="text-ink-2 mt-2">{describeChange(rate.outcome)}</p>
      </div>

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
