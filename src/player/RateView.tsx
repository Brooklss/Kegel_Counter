import { AccountBadge } from '@/components/AccountBadge'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { Badge, Button, Toggle } from '@/components/ui'
import { formatVariable, nextStep, VARIABLE_LABEL, type SessionPlan } from '@/domain/engine'
import type { Rating } from '@/domain/types'
import { cx } from '@/lib/cx'

// A simple effort scale. Together with whether every rep was completed, it drives progressive overload.
const OPTIONS: Array<{ value: Rating; label: string; hint: string; bars: number }> = [
  { value: 'easy', label: 'Easy', hint: 'Every rep clean, plenty left · RPE ≤ 4', bars: 1 },
  { value: 'right', label: 'Normal', hint: 'Challenging, every rep clean · RPE 5–7', bars: 2 },
  { value: 'hard', label: 'Hard', hint: 'Finished, but the last reps were shaky · RPE 8–9', bars: 3 },
  { value: 'failed', label: 'Too hard', hint: 'Fatigued: muscles gave out or form broke down · RPE 10', bars: 4 },
]

function overloadEffect(
  value: Rating,
  completed: boolean,
  discomfort: boolean,
  plan: SessionPlan,
  autoProgress: boolean,
): { text: string; tone: 'accent' | 'warn' | 'muted' } {
  if (!autoProgress) return { text: 'Manual progression is on — level stays unchanged', tone: 'muted' }
  if (discomfort || value === 'failed') {
    if (plan.level > 0) return { text: `Steps back to Level ${plan.level} + lighter recovery session`, tone: 'warn' }
    return { text: 'Schedules a lighter recovery session with extra reverse Kegels', tone: 'warn' }
  }
  if (!completed) return { text: `Partial session — holds at Level ${plan.level + 1}`, tone: 'muted' }
  if (value === 'hard') return { text: `Repeats Level ${plan.level + 1} so every rep is clean`, tone: 'muted' }
  if (plan.recovery) return { text: `Clears recovery — resumes progression at Level ${plan.level + 1}`, tone: 'muted' }
  if (plan.deload) return { text: `Deload week — keeps Level ${plan.level + 1} for recovery`, tone: 'muted' }
  const next = nextStep(plan.program, plan.level)
  if (!next) return { text: `Top of program reached (Level ${plan.level + 1})`, tone: 'accent' }
  return {
    text: `Steps up to Level ${plan.level + 2}: ${VARIABLE_LABEL[next.variable].toLowerCase()} ${formatVariable(next.variable, next.from)} → ${formatVariable(next.variable, next.to)}`,
    tone: 'accent',
  }
}

export function RateView({
  completed,
  plan,
  autoProgress,
  onSubmit,
  onDiscard,
}: {
  completed: boolean
  plan: SessionPlan
  autoProgress: boolean
  onSubmit: (r: Rating, discomfort: boolean, notes: string) => void
  onDiscard?: () => void
}) {
  const [rating, setRating] = useState<Rating | null>(null)
  const [discomfort, setDiscomfort] = useState(false)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="flex items-center justify-between pt-3">
        <Badge tone="accent">Level {plan.level + 1}</Badge>
        <AccountBadge />
      </div>
      <div className="pt-3 pb-6">
        <p className="text-sm text-ink-3">{completed ? 'Session complete' : 'Session ended early'}</p>
        <h1 className="font-display text-[2.2rem] leading-tight mt-1">How did Level {plan.level + 1} feel?</h1>
        <p className="text-sm text-ink-2 mt-2">
          {completed
            ? 'Your rating tells progressive overload whether to step up, repeat this level, or ease into recovery.'
            : "Partial sessions keep your current level. If you stopped because it felt too hard or caused discomfort, we'll step back."}
        </p>
      </div>
      <div role="radiogroup" aria-label="Difficulty" className="grid gap-2.5">
        {OPTIONS.map((o) => {
          const effect = overloadEffect(o.value, completed, discomfort, plan, autoProgress)
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={rating === o.value}
              onClick={() => setRating(o.value)}
              className={cx(
                'flex items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-colors',
                rating === o.value ? 'border-transparent bg-surface-2 ring-2 ring-accent' : 'border-line bg-surface hover:bg-surface-2',
              )}
            >
              <span className="flex items-end gap-0.5 h-5 shrink-0" aria-hidden="true">
                {[1, 2, 3, 4].map((b) => (
                  <span key={b} className={cx('w-1.5 rounded-full', b <= o.bars ? 'bg-accent-gradient' : 'bg-line')} style={{ height: `${b * 25}%` }} />
                ))}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{o.label}</span>
                <span className="block text-sm text-ink-3">{o.hint}</span>
                <span
                  className={cx(
                    'block text-xs mt-1',
                    effect.tone === 'accent' && 'text-accent',
                    effect.tone === 'warn' && 'text-warn',
                    effect.tone === 'muted' && 'text-ink-3',
                  )}
                >
                  {effect.text}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-5 rounded-2xl border border-line bg-surface px-4">
        <Toggle checked={discomfort} onChange={setDiscomfort} label="Any discomfort or pain?" description="We'll step back and give you a recovery session. Your safety comes first." />
      </div>
      {showNotes ? (
        <label className="block mt-4">
          <span className="sr-only">Notes</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Anything worth remembering?"
            className="w-full rounded-2xl border border-line bg-surface p-4 text-ink placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
      ) : (
        <button type="button" className="mt-4 text-sm text-ink-3 hover:text-ink-2 self-start" onClick={() => setShowNotes(true)}>
          + Add a note
        </button>
      )}
      <div className="mt-auto pt-8 grid gap-2">
        <Button block size="lg" disabled={!rating} onClick={() => rating && onSubmit(rating, discomfort, notes.trim())}>
          Save
        </Button>
        {onDiscard && (
          <Button block variant="ghost" onClick={onDiscard}>
            Discard workout
          </Button>
        )}
      </div>
    </motion.div>
  )
}
