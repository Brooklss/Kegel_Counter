import { AccountBadge } from '@/components/AccountBadge'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BaselineTest } from '@/components/BaselineTest'
import { Button, Icon, IconButton } from '@/components/ui'
import { addBaseline, getProgram } from '@/data/actions'
import { useAppState } from '@/data/store'
import { startingLevel } from '@/domain/engine'

export default function BaselinePage() {
  const navigate = useNavigate()
  const state = useAppState()
  const [done, setDone] = useState<{ before: number; after: number; hold: number; prevHold?: number } | null>(null)
  const prev = [...state.baselines].sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0]

  return (
    <div className="mx-auto w-full max-w-md min-h-dvh px-5 pt-safe pb-safe flex flex-col">
      <div className="h-14 flex items-center justify-between -mx-2">
        <IconButton label="Close" onClick={() => navigate(-1)}>
          <Icon name="close" />
        </IconButton>
        <AccountBadge />
      </div>
      <div className="flex-1 flex flex-col justify-center py-6">
        {done ? (
          <div className="text-center">
            <h1 className="font-display text-3xl">Baseline saved</h1>
            {done.prevHold != null && (
              <p className="text-ink-2 mt-3">
                Longest hold: {done.prevHold}s → <strong className="text-ink">{done.hold}s</strong>
                {done.hold > done.prevHold ? '. Measurably stronger.' : '.'}
              </p>
            )}
            <p className="text-ink-2 mt-2">
              {done.after > done.before
                ? `Your level moved up from ${done.before + 1} to ${done.after + 1} to match.`
                : 'Your current level already fits. Keep going.'}
            </p>
            <Button size="lg" className="mt-8" onClick={() => navigate('/progress')}>
              See progress
            </Button>
          </div>
        ) : (
          <BaselineTest
            onComplete={(r) => {
              const before = state.program.level
              addBaseline(r, true)
              const after = Math.max(before, startingLevel(getProgram(state.program.programId), r))
              setDone({ before, after, hold: r.longestHoldSeconds, prevHold: prev?.longestHoldSeconds })
            }}
          />
        )}
      </div>
    </div>
  )
}
