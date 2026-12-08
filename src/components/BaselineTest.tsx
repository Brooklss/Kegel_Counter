import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { coach } from '@/audio/coach'
import { Button } from '@/components/ui'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'

export interface BaselineResult {
  longestHoldSeconds: number
  flicksIn10s: number
}

type Stage = 'hold-intro' | 'holding' | 'flick-intro' | 'flicking' | 'done'

/**
 * The ~60-second baseline test:
 *  1. Longest comfortable hold: press and hold the button while squeezing.
 *  2. Quick flicks: tap once per quick squeeze for 10 seconds.
 */
export function BaselineTest({ onComplete, onSkip }: { onComplete: (r: BaselineResult) => void; onSkip?: () => void }) {
  const [stage, setStage] = useState<Stage>('hold-intro')
  const [hold, setHold] = useState(0)
  const [flicks, setFlicks] = useState(0)
  const [timeLeft, setTimeLeft] = useState(10)
  const holdStart = useRef(0)
  const raf = useRef(0)
  const [live, setLive] = useState(0)

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const startHold = () => {
    coach.unlock()
    holdStart.current = performance.now()
    platform.haptics.play('squeeze')
    setStage('holding')
    const tick = () => {
      const s = (performance.now() - holdStart.current) / 1000
      setLive(s)
      if (s >= 60) return endHold()
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  const endHold = () => {
    cancelAnimationFrame(raf.current)
    const s = Math.min(60, Math.round(((performance.now() - holdStart.current) / 1000) * 10) / 10)
    platform.haptics.play('release')
    setHold(s)
    setStage('flick-intro')
  }

  const startFlicks = () => {
    setFlicks(0)
    setTimeLeft(10)
    setStage('flicking')
    const t0 = performance.now()
    const tick = () => {
      const left = Math.max(0, 10 - (performance.now() - t0) / 1000)
      setTimeLeft(Math.ceil(left))
      if (left <= 0) {
        platform.haptics.play('done')
        coach.tone('done')
        setStage('done')
        return
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  return (
    <div className="flex flex-col items-center text-center">
      {stage === 'hold-intro' || stage === 'holding' ? (
        <>
          <p className="text-xs uppercase tracking-[0.18em] text-ink-3">Part 1 of 2 · Endurance</p>
          <h2 className="font-display text-2xl mt-2">Longest comfortable hold</h2>
          <p className="text-ink-2 text-sm mt-2 max-w-xs">
            Press and hold the circle as you squeeze. Let go the moment the squeeze fades or you need to hold your breath.
          </p>
          <button
            type="button"
            aria-label="Press and hold while squeezing"
            onPointerDown={(e) => {
              try {
                e.currentTarget.setPointerCapture(e.pointerId)
              } catch {
                /* synthetic or already-released pointer */
              }
              if (stage === 'hold-intro') startHold()
            }}
            onPointerUp={() => stage === 'holding' && endHold()}
            onPointerCancel={() => stage === 'holding' && endHold()}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && stage === 'hold-intro' && startHold()}
            onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && stage === 'holding' && endHold()}
            className="relative mt-8 size-52 rounded-full grid place-items-center touch-none select-none"
          >
            <motion.span
              className="absolute inset-0 rounded-full bg-accent-gradient"
              animate={{ scale: stage === 'holding' ? 0.78 : 1, opacity: stage === 'holding' ? 1 : 0.75 }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            />
            <span className="relative font-display text-5xl text-white tabular">{stage === 'holding' ? live.toFixed(1) : 'Hold'}</span>
          </button>
          <p className="text-xs text-ink-3 mt-6">Keep breathing. Glutes and belly stay soft.</p>
        </>
      ) : stage === 'flick-intro' || stage === 'flicking' ? (
        <>
          <p className="text-xs uppercase tracking-[0.18em] text-ink-3">Part 2 of 2 · Speed</p>
          <h2 className="font-display text-2xl mt-2">Quick flicks in 10 seconds</h2>
          <p className="text-ink-2 text-sm mt-2 max-w-xs">Squeeze and fully let go as fast as you cleanly can. Tap once per squeeze.</p>
          <p className="text-sm text-ink-3 mt-2">Hold recorded: {hold}s</p>
          {stage === 'flick-intro' ? (
            <Button className="mt-8" size="lg" onClick={startFlicks}>
              Start 10-second count
            </Button>
          ) : (
            <button
              type="button"
              aria-label={`Tap per squeeze. ${flicks} counted, ${timeLeft} seconds left`}
              onPointerDown={() => {
                setFlicks((f) => f + 1)
                platform.haptics.play('hold')
              }}
              className="relative mt-8 size-52 rounded-full grid place-items-center touch-manipulation select-none active:scale-95 transition-transform"
            >
              <span className="absolute inset-0 rounded-full bg-accent-gradient opacity-85" />
              <span className="relative text-white">
                <span className="block font-display text-6xl tabular">{flicks}</span>
                <span className="block text-sm opacity-80">{timeLeft}s left</span>
              </span>
            </button>
          )}
        </>
      ) : (
        <>
          <h2 className="font-display text-2xl">Your baseline</h2>
          <div className="grid grid-cols-2 gap-4 mt-6 w-full max-w-xs">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="text-xs text-ink-3">Longest hold</div>
              <div className="font-display text-3xl mt-1">{hold}s</div>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <div className="text-xs text-ink-3">Flicks in 10s</div>
              <div className="font-display text-3xl mt-1">{flicks}</div>
            </div>
          </div>
          <p className="text-sm text-ink-2 mt-4 max-w-xs">Your starting level is set from these numbers. We'll ask you to re-test every 4 weeks.</p>
          <div className="flex gap-3 mt-8">
            <Button variant="secondary" onClick={() => setStage('hold-intro')}>
              Redo
            </Button>
            <Button onClick={() => onComplete({ longestHoldSeconds: hold, flicksIn10s: flicks })}>Use these</Button>
          </div>
        </>
      )}
      {onSkip && stage !== 'done' && (
        <button type="button" onClick={onSkip} className={cx('mt-8 text-sm text-ink-3 hover:text-ink-2')}>
          Skip for now
        </button>
      )}
    </div>
  )
}
