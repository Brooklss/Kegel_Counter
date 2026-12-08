import { AccountBadge } from '@/components/AccountBadge'
import { AnimatePresence, motion, useReducedMotion, useTransform } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { coach } from '@/audio/coach'
import { Badge, Button, Icon, IconButton, Sheet } from '@/components/ui'
import { currentPlan, rateSession, saveSession, updateSettings, type RateResult } from '@/data/actions'
import { store, uid, useSettings } from '@/data/store'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import { formatVariable } from '@/domain/engine'
import type { Step } from '@/domain/types'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { playDoneCues, playStepCues } from './cues'
import { Orb } from './Orb'
import { RateView } from './RateView'
import { SummaryView } from './SummaryView'
import { usePlayer, useWakeLock, type PlayerResult } from './usePlayer'

type Phase = 'intro' | 'playing' | 'rate' | 'summary'

export default function PlayerPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const reduced = useReducedMotion() ?? false
  // Freeze the plan for the whole session, even if state changes underneath.
  const [plan] = useState(() => currentPlan())
  const [sessionId] = useState(uid)
  const [phase, setPhase] = useState<Phase>('intro')
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [result, setResult] = useState<PlayerResult | null>(null)
  const [rate, setRate] = useState<RateResult | null>(null)

  const onEnter = useCallback(
    (step: Step, i: number) => {
      const prev = plan.workout.steps[i - 1]
      const firstOfBlock = !prev || prev.blockIndex !== step.blockIndex
      playStepCues(step, store.get().settings, firstOfBlock, EXERCISE_BY_ID[step.exerciseId].name)
    },
    [plan],
  )

  const onFinish = useCallback(
    (r: PlayerResult) => {
      platform.haptics.stop()
      coach.silence()
      if (r.durationSeconds < 10 && !r.completed) {
        navigate('/', { replace: true })
        return
      }
      saveSession({
        id: sessionId,
        kind: 'workout',
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        programId: plan.program.id,
        programName: plan.program.name,
        level: plan.level,
        deload: plan.deload,
        completed: r.completed,
        discomfort: false,
        durationSeconds: r.durationSeconds,
        tensionSeconds: r.tensionSeconds,
        longestHoldSeconds: r.longestHoldSeconds,
        flicks: r.flicks,
        contractions: r.contractions,
        sets: r.sets,
        updatedAt: new Date().toISOString(),
      })
      if (r.completed) playDoneCues(store.get().settings)
      setResult(r)
      setPhase('rate')
    },
    [navigate, plan, sessionId],
  )

  const player = usePlayer(plan.workout, onEnter, onFinish)
  useWakeLock(phase === 'playing' && player.status === 'running')

  const begin = () => {
    coach.unlock()
    setPhase('playing')
    player.start()
  }

  // Keyboard: space = pause/resume, → = skip phase, Esc = end.
  useEffect(() => {
    if (phase !== 'playing') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (player.status === 'running') player.pause()
        else player.resume()
      } else if (e.code === 'ArrowRight') player.skipStep()
      else if (e.code === 'Escape') {
        player.pause()
        setConfirmEnd(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, player])

  if (phase === 'intro') return <Intro plan={plan} onBegin={begin} onClose={() => navigate(-1)} />

  if (phase === 'rate' && result)
    return (
      <RateView
        completed={result.completed}
        onSubmit={(rating, discomfort, notes) => {
          setRate(rateSession(sessionId, rating, discomfort, notes))
          setPhase('summary')
        }}
      />
    )

  if (phase === 'summary' && result && rate) return <SummaryView result={result} rate={rate} onDone={() => navigate('/', { replace: true })} />

  const step = player.step
  const discreet = settings.discreet
  const block = step ? plan.workout.blocks[step.blockIndex] : undefined
  const paused = player.status === 'paused'

  return (
    <div className="fixed inset-0 z-40 bg-bg flex flex-col pt-safe pb-safe">
      {/* top bar */}
      <div className="flex items-center justify-between px-3">
        <IconButton
          label="End session"
          onClick={() => {
            player.pause()
            setConfirmEnd(true)
          }}
        >
          <Icon name="close" />
        </IconButton>
        <div className="text-center min-w-0">
          {!discreet && block && (
            <>
              <div className="text-sm font-medium truncate">{block.name}</div>
              <div className="text-xs text-ink-3">
                {step!.blockIndex + 1} of {plan.workout.blocks.length}
              </div>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <IconButton
            label={settings.tones || settings.voice ? 'Mute sounds' : 'Turn sounds on'}
            onClick={() => updateSettings(settings.tones || settings.voice ? { tones: false, voice: false } : { tones: true })}
          >
            <Icon name="volume" className={cx(!(settings.tones || settings.voice) && 'opacity-40')} />
          </IconButton>
          <AccountBadge />
        </div>
      </div>
      <ProgressBar overall={player.overall} />

      {/* stage */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8 px-6" aria-live="polite">
        <Orb intensity={player.intensity} stepProgress={player.stepProgress} step={step} reduced={reduced}>
          {!discreet && <span className="font-display text-5xl tabular text-white/95 drop-shadow">{player.secondsLeft}</span>}
        </Orb>
        <div className="text-center min-h-28">
          {discreet ? (
            <BreathDots breath={step?.breath} />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={player.index}
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                <div className={cx('font-display text-[2.75rem] leading-none tracking-tight', step?.cue === 'lock' && 'text-gradient')}>
                  {paused ? 'Paused' : step?.label}
                </div>
                <div className="text-ink-3 mt-3 text-[0.95rem]">{step?.sub}</div>
                {step?.repIndex === -1 && step.label === 'Get ready' && (
                  <p className="text-ink-2 mt-3 max-w-xs mx-auto text-sm">{EXERCISE_BY_ID[step.exerciseId].howTo[0]}</p>
                )}
                {step && step.breath !== 'natural' && step.repIndex !== -1 && (
                  <div className="text-xs uppercase tracking-[0.18em] text-ink-3 mt-2">{step.breath === 'in' ? 'breathe in' : 'breathe out'}</div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* controls */}
      <div className="flex items-center justify-center gap-6 pb-6">
        <IconButton label="Skip exercise" onClick={player.skipBlock} className="size-14">
          <Icon name="skip" />
        </IconButton>
        <button
          type="button"
          aria-label={paused ? 'Resume' : 'Pause'}
          onClick={paused ? player.resume : player.pause}
          className="size-20 rounded-full bg-accent-gradient text-on-accent grid place-items-center shadow-[0_10px_40px_-12px_var(--accent-b)] active:scale-95 transition-transform"
        >
          <Icon name={paused ? 'play' : 'pause'} size={28} strokeWidth={2.4} />
        </button>
        <IconButton label="Skip phase" onClick={player.skipStep} className="size-14">
          <Icon name="chevronRight" />
        </IconButton>
      </div>

      <Sheet
        open={confirmEnd}
        onClose={() => {
          setConfirmEnd(false)
          player.resume()
        }}
        title="End session?"
      >
        <p className="text-ink-2">What you've done so far will be saved.</p>
        <div className="grid gap-2.5 mt-6">
          <Button
            onClick={() => {
              setConfirmEnd(false)
              player.end()
            }}
          >
            End and save
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setConfirmEnd(false)
              player.resume()
            }}
          >
            Keep going
          </Button>
        </div>
      </Sheet>
    </div>
  )
}

function ProgressBar({ overall }: { overall: ReturnType<typeof usePlayer>['overall'] }) {
  const width = useTransform(overall, (v) => `${v * 100}%`)
  return (
    <div className="mx-5 mt-2 h-1 rounded-full bg-surface-2 overflow-hidden" role="presentation">
      <motion.div className="h-full bg-accent-gradient rounded-full" style={{ width }} />
    </div>
  )
}

/** Wordless breath indicator for discreet mode. */
function BreathDots({ breath }: { breath?: Step['breath'] }) {
  return (
    <div className="flex items-center justify-center gap-2 h-28" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cx(
            'size-2 rounded-full bg-ink-3 transition-all duration-700',
            breath === 'in' && 'translate-y-[-6px] bg-accent',
            breath === 'out' && 'translate-y-[6px] bg-accent-2',
          )}
          style={{ transitionDelay: `${i * 90}ms` }}
        />
      ))}
    </div>
  )
}

function Intro({ plan, onBegin, onClose }: { plan: ReturnType<typeof currentPlan>; onBegin: () => void; onClose: () => void }) {
  const settings = useSettings()
  const mins = Math.max(1, Math.round(plan.workout.totalSeconds / 60))
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="flex items-center justify-between -mx-2 pt-2">
        <IconButton label="Close" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
        <AccountBadge />
      </div>
      <div className="pt-4 pb-6">
        <div className="flex gap-2 mb-3">
          <Badge tone="accent">Level {plan.level + 1}</Badge>
          {plan.recovery ? <Badge tone="warn">Recovery · lighter</Badge> : plan.deload && <Badge tone="warn">Deload week · lighter</Badge>}
        </div>
        <h1 className="font-display text-[2.4rem] leading-tight">{settings.discreet ? 'Session' : plan.program.name}</h1>
        <p className="text-ink-2 mt-1">
          About {mins} min · {plan.workout.blocks.length} parts · {formatVariable('holdSeconds', plan.params.holdSeconds)} holds
        </p>
      </div>
      <ol className="grid gap-2">
        {plan.workout.blocks.map((b, i) => (
          <li key={i} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
            <div className="min-w-0">
              <div className="font-medium">{b.name}</div>
              <div className="text-sm text-ink-3 truncate">{EXERCISE_BY_ID[b.exerciseId].summary}</div>
            </div>
            <div className="text-sm text-ink-2 tabular shrink-0 pl-3">
              {b.sets > 1 ? `${b.sets} × ` : ''}
              {b.repsPerSet}
              {b.holdSeconds > 0 && b.exerciseId !== 'pyramid' ? ` · ${b.holdSeconds}s` : ''}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2 mt-5">
        <Chip on={settings.haptics} onClick={() => updateSettings({ haptics: !settings.haptics })}>
          Haptics{settings.haptics && !platform.haptics.supported ? ' (as sound)' : ''}
        </Chip>
        <Chip on={settings.tones} onClick={() => updateSettings({ tones: !settings.tones })}>
          Tones
        </Chip>
        {coach.voiceSupported && (
          <Chip on={settings.voice} onClick={() => updateSettings({ voice: !settings.voice })}>
            Voice coach
          </Chip>
        )}
        <Chip on={settings.discreet} onClick={() => updateSettings({ discreet: !settings.discreet })}>
          Discreet
        </Chip>
      </div>
      <p className="text-xs text-ink-3 mt-5">Breathe normally. Keep your glutes, thighs and belly relaxed. Stop if anything hurts.</p>
      <div className="mt-auto pt-8">
        <Button block size="lg" onClick={onBegin}>
          <Icon name="play" size={18} /> Begin
        </Button>
      </div>
    </motion.div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx('h-9 px-3.5 rounded-full text-sm border transition-colors', on ? 'bg-surface-2 border-accent/50 text-ink' : 'border-line text-ink-3')}
    >
      {children}
    </button>
  )
}
