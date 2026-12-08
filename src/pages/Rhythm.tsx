import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { coach } from '@/audio/coach'
import { AccountBadge } from '@/components/AccountBadge'
import { Button, Icon, IconButton, Segmented } from '@/components/ui'
import { currentPlan, recordRhythm } from '@/data/actions'
import { useAppState } from '@/data/store'
import { makePattern, RhythmScorer, targetOn, type Window } from '@/domain/rhythm'
import { platform } from '@/platform'

/** Seconds of the future visible to the right of the playhead. */
const LOOKAHEAD = 6
const LOOKBEHIND = 2

type Stage = 'intro' | 'playing' | 'done'

export default function RhythmPage() {
  const navigate = useNavigate()
  const state = useAppState()
  const { rhythmBest } = state
  const plan = currentPlan(state)
  const [duration, setDuration] = useState<30 | 60 | 90>(60)
  const [matchLevel, setMatchLevel] = useState(true)
  const [stage, setStage] = useState<Stage>('intro')
  const [score, setScore] = useState(0)
  const [live, setLive] = useState(100)
  const [prevBest, setPrevBest] = useState(rhythmBest)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pressed = useRef(false)
  const stageRef = useRef<Stage>(stage)
  stageRef.current = stage
  const raf = useRef(0)

  const setPressed = useCallback((v: boolean) => {
    if (pressed.current === v) return
    pressed.current = v
    if (stageRef.current === 'playing') platform.haptics.play(v ? 'squeeze' : 'release')
  }, [])

  const start = useCallback(() => {
    coach.unlock()
    setPrevBest(rhythmBest)
    setStage('playing')
    const pattern = makePattern(duration, Date.now(), { maxHold: matchLevel ? plan.params.holdSeconds : 6 })
    const scorer = new RhythmScorer(pattern)
    const history: Array<{ t: number; on: boolean }> = []
    const t0 = performance.now() + 50
    let last = t0
    let lastLive = 0

    const frame = (now: number) => {
      const t = Math.max(0, (now - t0) / 1000)
      const dt = Math.max(0, (now - last) / 1000)
      last = now
      scorer.sample(t, dt, pressed.current)
      history.push({ t, on: pressed.current })
      while (history.length && history[0].t < t - LOOKBEHIND - 0.5) history.shift()
      draw(canvas.current, pattern, history, t, duration)
      if (now - lastLive > 250) {
        setLive(scorer.accuracy)
        lastLive = now
      }
      if (t >= duration) {
        const final = scorer.accuracy
        setScore(final)
        recordRhythm(final, duration, Math.round(scorer.pressedTime))
        platform.haptics.play('done')
        coach.tone('done')
        setStage('done')
        return
      }
      raf.current = requestAnimationFrame(frame)
    }
    raf.current = requestAnimationFrame(frame)
  }, [rhythmBest, duration, matchLevel, plan.params.holdSeconds])

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // Space bar = squeeze on keyboards.
  useEffect(() => {
    if (stage !== 'playing') return
    const down = (e: KeyboardEvent) => e.code === 'Space' && (e.preventDefault(), setPressed(true))
    const up = (e: KeyboardEvent) => e.code === 'Space' && setPressed(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [stage, setPressed])

  return (
    <div className="fixed inset-0 z-40 bg-bg flex flex-col pt-safe pb-safe">
      <div className="flex items-center justify-between px-3 h-14">
        <IconButton
          label="Close"
          onClick={() => {
            cancelAnimationFrame(raf.current)
            navigate(-1)
          }}
        >
          <Icon name="close" />
        </IconButton>
        {stage === 'playing' && <span className="tabular text-sm text-ink-2">{live}% in sync</span>}
        <AccountBadge />
      </div>

      {stage === 'intro' && (
        <div className="flex-1 flex flex-col justify-center px-6 max-w-md mx-auto text-center">
          <Icon name="waves" size={40} className="mx-auto text-accent" />
          <h1 className="font-display text-3xl mt-4">Rhythm</h1>
          <p className="text-ink-2 mt-3">
            A line flows towards you. When it rises, squeeze and hold your finger on the screen. When it falls, let go of both. Scored on timing.
          </p>
          <div className="mt-6 grid gap-3 w-full max-w-xs mx-auto">
            <Segmented
              label="Duration"
              value={String(duration)}
              onChange={(v) => setDuration(Number(v) as 30 | 60 | 90)}
              options={[
                { value: '30', label: '30s' },
                { value: '60', label: '60s' },
                { value: '90', label: '90s' },
              ]}
            />
            <Segmented
              label="Hold pace"
              value={matchLevel ? 'level' : 'standard'}
              onChange={(v) => setMatchLevel(v === 'level')}
              options={[
                { value: 'level', label: `My level · ${plan.params.holdSeconds}s` },
                { value: 'standard', label: 'Standard · 6s' },
              ]}
            />
          </div>
          {rhythmBest > 0 && <p className="text-sm text-ink-3 mt-4">Best so far: {rhythmBest}%</p>}
          <Button size="lg" className="mt-6" onClick={start}>
            Start
          </Button>
        </div>
      )}

      {stage === 'playing' && (
        <div
          className="flex-1 relative touch-none select-none"
          onPointerDown={() => setPressed(true)}
          onPointerUp={() => setPressed(false)}
          onPointerCancel={() => setPressed(false)}
          onPointerLeave={() => setPressed(false)}
          role="application"
          aria-label="Hold anywhere while squeezing, release when relaxing. Space bar also works."
        >
          <canvas ref={canvas} className="absolute inset-0 size-full" />
          <p className="absolute bottom-6 inset-x-0 text-center text-xs text-ink-3 pointer-events-none">Hold anywhere to squeeze</p>
        </div>
      )}

      {stage === 'done' && (
        <div className="flex-1 flex flex-col justify-center px-6 max-w-md mx-auto text-center">
          <div className="text-ink-3 text-sm">Timing accuracy</div>
          <div className="font-display text-7xl mt-2 text-gradient">{score}%</div>
          <p className="text-ink-2 mt-4">{score > prevBest ? 'A new personal best.' : score >= 85 ? 'Beautifully in sync.' : 'Good practice. Timing improves fast.'}</p>
          <div className="grid gap-2.5 mt-8">
            <Button size="lg" onClick={start}>
              Play again
            </Button>
            <Button variant="secondary" onClick={() => navigate('/', { replace: true })}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function css(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** Target line (where you should be) and your trail (where you were), scrolling right → left. */
function draw(el: HTMLCanvasElement | null, pattern: Window[], history: Array<{ t: number; on: boolean }>, t: number, duration: number) {
  if (!el) return
  const dpr = window.devicePixelRatio || 1
  const w = el.clientWidth
  const h = el.clientHeight
  if (el.width !== Math.round(w * dpr)) {
    el.width = Math.round(w * dpr)
    el.height = Math.round(h * dpr)
  }
  const ctx = el.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const playX = w * 0.25
  const pxPerSec = (w - playX) / LOOKAHEAD
  const yLow = h * 0.68
  const yHigh = h * 0.32
  const xOf = (time: number) => playX + (time - t) * pxPerSec
  const accentA = css('--accent-a')
  const accentB = css('--accent-b')
  const line = css('--line')
  const ink3 = css('--ink-3')

  // guide rails
  ctx.strokeStyle = line
  ctx.lineWidth = 1
  ;[yLow, yHigh].forEach((y) => {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  })

  // target line
  const grad = ctx.createLinearGradient(0, 0, w, 0)
  grad.addColorStop(0, accentA)
  grad.addColorStop(1, accentB)
  ctx.strokeStyle = grad
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const ramp = 0.25
  let x = xOf(t - LOOKBEHIND)
  ctx.moveTo(x, yLow)
  for (const win of pattern) {
    if (win.end < t - LOOKBEHIND || win.start > t + LOOKAHEAD) continue
    ctx.lineTo(xOf(win.start - ramp / 2), yLow)
    ctx.lineTo(xOf(win.start + ramp / 2), yHigh)
    ctx.lineTo(xOf(win.end - ramp / 2), yHigh)
    ctx.lineTo(xOf(win.end + ramp / 2), yLow)
  }
  x = xOf(t + LOOKAHEAD)
  ctx.lineTo(x, yLow)
  ctx.stroke()

  // your trail
  ctx.strokeStyle = ink3
  ctx.lineWidth = 2
  ctx.setLineDash([2, 5])
  ctx.beginPath()
  history.forEach((p, i) => {
    const px = xOf(p.t)
    const py = p.on ? yHigh : yLow
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  })
  ctx.stroke()
  ctx.setLineDash([])

  // playhead
  const on = history.at(-1)?.on ?? false
  const match = on === targetOn(pattern, t)
  ctx.strokeStyle = line
  ctx.beginPath()
  ctx.moveTo(playX, 0)
  ctx.lineTo(playX, h)
  ctx.stroke()
  ctx.fillStyle = match ? accentA : ink3
  ctx.shadowColor = match ? accentA : 'transparent'
  ctx.shadowBlur = match ? 24 : 0
  ctx.beginPath()
  ctx.arc(playX, on ? yHigh : yLow, on ? 13 : 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0

  // countdown
  ctx.fillStyle = ink3
  ctx.font = '500 13px "Inter Variable", sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(`${Math.max(0, Math.ceil(duration - t))}s`, w - 16, 24)
}
