import { motion } from 'framer-motion'
import { useState } from 'react'
import { Button, Toggle } from '@/components/ui'
import type { Rating } from '@/domain/types'
import { cx } from '@/lib/cx'

const OPTIONS: Array<{ value: Rating; label: string; hint: string; bars: number }> = [
  { value: 'easy', label: 'Easy', hint: 'Could do more', bars: 1 },
  { value: 'right', label: 'Just right', hint: 'Challenging, but clean', bars: 2 },
  { value: 'hard', label: 'Hard', hint: 'Finished, but it was tough', bars: 3 },
  { value: 'failed', label: "Couldn't finish", hint: 'Too much today', bars: 4 },
]

export function RateView({ completed, onSubmit }: { completed: boolean; onSubmit: (r: Rating, discomfort: boolean, notes: string) => void }) {
  const [rating, setRating] = useState<Rating | null>(completed ? null : 'failed')
  const [discomfort, setDiscomfort] = useState(false)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="pt-10 pb-6">
        <p className="text-sm text-ink-3">{completed ? 'Session complete' : 'Session ended early, progress saved'}</p>
        <h1 className="font-display text-[2.2rem] leading-tight mt-1">How did that feel?</h1>
      </div>
      <div role="radiogroup" aria-label="Difficulty" className="grid gap-2.5">
        {OPTIONS.map((o) => (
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
            <span className="flex items-end gap-0.5 h-5" aria-hidden="true">
              {[1, 2, 3, 4].map((b) => (
                <span key={b} className={cx('w-1.5 rounded-full', b <= o.bars ? 'bg-accent-gradient' : 'bg-line')} style={{ height: `${b * 25}%` }} />
              ))}
            </span>
            <span>
              <span className="block font-medium">{o.label}</span>
              <span className="block text-sm text-ink-3">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-2xl border border-line bg-surface px-4">
        <Toggle checked={discomfort} onChange={setDiscomfort} label="Any discomfort or pain?" description="We'll ease off. Your safety comes first." />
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
      <div className="mt-auto pt-8">
        <Button block size="lg" disabled={!rating} onClick={() => rating && onSubmit(rating, discomfort, notes.trim())}>
          Save
        </Button>
      </div>
    </motion.div>
  )
}
