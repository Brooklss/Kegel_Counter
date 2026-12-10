import { AccountBadge } from '@/components/AccountBadge'
import { AnimatePresence, motion, useReducedMotion, useTransform } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { coach } from '@/audio/coach'
import { Badge, Button, Icon, IconButton, Sheet } from '@/components/ui'
import { currentPlan, deleteSession, rateSession, saveSession, updateSettings, type RateResult } from '@/data/actions'
import { store, uid, useSettings } from '@/data/store'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import { formatVariable } from '@/domain/engine'
import { TRAINING } from '@/config/training'
import type { Step } from '@/domain/types'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { playCountdown, playDoneCues, playStepCues } from './cues'
import { instructionFor, progressLabel } from './instructions'
import { Orb } from './Orb'
import { RateView } from './RateView'
import { SummaryView } from './SummaryView'
import { usePlayer, useWakeLock, type PlayerResult } from './usePlayer'

type Phase = 'intro' | 'playing' | 'too-little' | 'rate' | 'summary'

export default function PlayerPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const reduced = useReducedMotion() ?? false
  // Freeze the plan for the whole session, even if state changes underneath.
  const [plan] = useState(() => currentPlan())
  const [sessionId] = useState(uid)
  const [phase, setPhase] = useState<Phase>('intro')
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [howTo, setHowTo] = useState(false)
  const [result, setResult] = useState<PlayerResult | null>(null)
  const [rate, setRate] = useState<RateResult | null>(null)

  const onEnter = useCallback(
    (step: Step) => {
      const settings = store.get().settings
      const ex = EXERCISE_BY_ID[step.exerciseId]
      const block = plan.workout.blocks[step.blockIndex]
      playStepCues(step, settings, instructionFor(step, block?.name ?? ex.name, settings.discreet, ex.say).say)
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
      // Too little actually done (mostly skipped): don't save, don't reward.
      if (r.repShare < TRAINING.countAtRepShare) {
        setResult(r)
        setPhase('too-little')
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

  const player = usePlayer(plan.workout, onEnter, onFinish, { keepRunningInBackground: settings.keepRunningInBackground })
  useWakeLock(phase === 'playing' && player.status === 'running')

  const begin = () => {
    coach.unlock()
    setPhase('playing')
    player.start()
  }

  // Count the last 3 seconds of long holds out loud, so eyes can stay closed.
  const curStep = player.step
  useEffect(() => {
    if (phase !== 'playing' || player.status !== 'running' || !curStep) return
    if ((curStep.kind === 'hold' || curStep.label === 'Drop & breathe') && curStep.seconds >= 5 && player.secondsLeft >= 1 && player.secondsLeft <= 3) {
      playCountdown(player.secondsLeft, store.get().settings)
    }
  }, [player.secondsLeft, curStep, phase, player.status])

  // Keyboard: space = pause/resume, ← = previous, → = skip phase, Esc = end.
  useEffect(() => {
    if (phase !== 'playing') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (player.status === 'running') player.pause()
        else player.resume()
      } else if (e.code === 'ArrowRight') player.skipStep()
      else if (e.code === 'ArrowLeft') player.prevStep()
      else if (e.code === 'Escape') {
        player.pause()
        setConfirmEnd(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, player])

  if (phase === 'intro') return <Intro plan={plan} onBegin={begin} onClose={() => navigate(-1)} />

  if (phase === 'too-little' && result) return <TooLittleView result={result} onRetry={() => window.location.reload()} onHome={() => navigate('/', { replace: true })} />

  if (phase === 'rate' && result)
    return (
      <RateView
        completed={result.completed}
        plan={plan}
        autoProgress={settings.autoProgress}
        onSubmit={(rating, discomfort, notes) => {
          setRate(rateSession(sessionId, rating, discomfort, notes))
          setPhase('summary')
        }}
        onDiscard={() => {
          deleteSession(sessionId)
          navigate('/', { replace: true })
        }}
      />
    )

  if (phase === 'summary' && result && rate) return <SummaryView sessionId={sessionId} result={result} rate={rate} onDone={() => navigate('/', { replace: true })} />

  const step = player.step
  const discreet = settings.discreet
  const block = step ? plan.workout.blocks[step.blockIndex] : undefined
  const paused = player.status === 'paused'
  const ex = step ? EXERCISE_BY_ID[step.exerciseId] : undefined
  const ins = step && block ? instructionFor(step, block.name, discreet, ex?.say) : null
  const reps = step && block ? progressLabel(step, block.repsPerSet, block.sets) : null
  const gettingReady = step?.label === 'Get ready'
  const nextBlock = block ? plan.workout.blocks[block.index + 1] : undefined
  const nextS = player.nextStep
  const nextIns = nextS && !gettingReady ? instructionFor(nextS, nextS.label, discreet) : null
  // A gentle heads-up while relaxing: what comes next, or the next exercise after this one.
  const upNext =
    ins && ins.tone !== 'tight' && step && step.seconds >= 2
      ? nextS?.label === 'Get ready'
        ? discreet
          ? `part ${(nextBlock?.index ?? 0) + 1}`
          : (nextBlock?.name ?? null)
        : nextIns && nextIns.tone === 'tight'
          ? nextIns.label
          : null
      : null
  const openHowTo = () => {
    player.pause()
    setHowTo(true)
  }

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
        <button type="button" onClick={openHowTo} className="text-center min-w-0 flex-1 px-2 rounded-xl hover:bg-surface-2" aria-label="How to do this exercise">
          {block && (
            <>
              <div className="text-sm font-medium truncate">
                {discreet ? `Part ${block.index + 1}` : block.name} <Icon name="info" size={14} className="inline -mt-0.5 text-ink-3" />
              </div>
              <div className="text-xs text-ink-3">
                Exercise {step!.blockIndex + 1} of {plan.workout.blocks.length}
              </div>
            </>
          )}
        </button>
        <div className="flex items-center gap-1">
          <IconButton
            label={discreet ? 'Turn discreet mode off' : 'Turn discreet mode on'}
            onClick={() => updateSettings({ discreet: !discreet })}
          >
            <Icon name="eyeOff" className={cx(!discreet && 'opacity-40')} />
          </IconButton>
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
      <div className="relative flex-1 min-h-0">
        <ToneGlow tone={ins?.tone ?? 'rest'} paused={paused} />
        <div
          className="relative h-full overflow-y-auto flex flex-col items-center justify-center gap-5 px-5 py-4"
          aria-live={paused || gettingReady || (step?.seconds ?? 0) >= 2 ? 'polite' : 'off'}
        >
          <Orb intensity={player.intensity} stepProgress={player.stepProgress} step={step} reduced={reduced}>
            <span className="font-display text-5xl tabular text-white/95 drop-shadow">{step && step.seconds < 1 ? '·' : player.secondsLeft}</span>
          </Orb>
          <div className="text-center w-full max-w-sm min-h-[9.5rem]">
            {paused ? (
              <>
                <div className="font-display text-[2.5rem] leading-none">Paused</div>
                <p className="text-ink-2 mt-3">Tap play to continue.</p>
              </>
            ) : gettingReady && ex && block ? (
              <AnimatePresence mode="wait">
                <motion.div key={`ready-${player.index}`} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0 }}>
                  <div className="text-xs uppercase tracking-[0.18em] text-ink-3">Up next · starts in {player.secondsLeft}s</div>
                  <div className="font-display text-[2rem] leading-tight mt-1">{discreet ? `Part ${block.index + 1}` : ex.name}</div>
                  {!discreet && <p className="text-ink text-xl leading-snug mt-3">{ex.say}</p>}
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                    {!discreet && (
                      <button type="button" onClick={openHowTo} className="h-9 px-3 rounded-full border border-line text-sm text-ink-2 hover:bg-surface-2">
                        How to do it
                      </button>
                    )}
                    {coach.voiceSupported && !settings.voice && (
                      <button
                        type="button"
                        onClick={() => updateSettings({ voice: true })}
                        className="h-9 px-3 rounded-full border border-accent/50 bg-surface-2 text-sm text-ink inline-flex items-center gap-1.5"
                      >
                        <Icon name="volume" size={16} /> Turn on voice guide
                      </button>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            ) : (
              ins && (
                <div>
                  <div
                    className={cx(
                      'font-display text-[3.4rem] sm:text-[3.8rem] leading-none tracking-tight transition-colors duration-300',
                      ins.tone === 'tight' ? 'text-ink' : ins.tone === 'loose' ? 'text-accent' : 'text-ink-2',
                      step?.cue === 'lock' && 'text-gradient',
                    )}
                  >
                    {ins.label}
                  </div>
                  {ins.cue && <p className="text-ink-2 text-xl mt-3 leading-snug">{ins.cue}</p>}
                  {reps && <p className="text-ink-3 text-sm mt-2 tabular">{reps}</p>}
                  {upNext && <p className="text-ink-3 text-sm mt-1">Next: {upNext}</p>}
                  {discreet && <BreathDots breath={step?.breath} />}
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* controls */}
      <div className="flex flex-col items-center gap-2 pb-5 pt-2 shrink-0">
        <div className="flex items-center justify-center gap-5">
          <IconButton label="Previous phase" onClick={player.prevStep} className="size-13">
            <Icon name="chevronLeft" />
          </IconButton>
          <button
            type="button"
            aria-label={paused ? 'Resume' : 'Pause'}
            onClick={paused ? player.resume : player.pause}
            className="size-20 rounded-full bg-accent-gradient text-on-accent grid place-items-center shadow-[0_10px_40px_-12px_var(--accent-b)] active:scale-95 transition-transform"
          >
            <Icon name={paused ? 'play' : 'pause'} size={28} strokeWidth={2.4} />
          </button>
          <IconButton label="Skip phase" onClick={player.skipStep} className="size-13">
            <Icon name="chevronRight" />
          </IconButton>
        </div>
        <div className="flex items-center gap-5 text-xs text-ink-3">
          <button type="button" onClick={player.restartBlock} className="hover:text-ink py-1 px-2">
            Restart part
          </button>
          <button type="button" onClick={player.skipBlock} className="hover:text-ink py-1 px-2 inline-flex items-center gap-1">
            Skip part <Icon name="skip" size={14} />
          </button>
        </div>
      </div>

      <Sheet
        open={howTo}
        onClose={() => {
          setHowTo(false)
          player.resume()
        }}
        title={discreet && block ? `Part ${block.index + 1}` : (ex?.name ?? 'How to')}
      >
        {ex && (
          <>
            {!discreet && <p className="text-ink-2">{ex.summary}</p>}
            <ol className="mt-4 grid gap-2 list-decimal pl-5 text-ink-2">
              {ex.howTo.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ol>
            <Button
              block
              className="mt-6"
              onClick={() => {
                setHowTo(false)
                player.resume()
              }}
            >
              Got it, continue
            </Button>
          </>
        )}
      </Sheet>

      <Sheet
        open={confirmEnd}
        onClose={() => {
          setConfirmEnd(false)
          player.resume()
        }}
        title="End session?"
      >
        <p className="text-ink-2">Save to rate if Level {plan.level + 1} felt Easy, Normal, or Hard for progressive overload — or discard without logging.</p>
        <div className="grid gap-2.5 mt-6">
          <Button
            onClick={() => {
              setConfirmEnd(false)
              player.end()
            }}
          >
            End &amp; rate
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setConfirmEnd(false)
              platform.haptics.stop()
              coach.silence()
              player.discard()
              navigate('/', { replace: true })
            }}
          >
            Discard workout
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
    <div className="flex items-center justify-center gap-2 h-10 mt-1" aria-hidden="true">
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
          About {mins} min · {plan.workout.blocks.length} parts{!settings.discreet && plan.workout.blocks.some((b) => b.holdSeconds > 0) ? ` · ${formatVariable('holdSeconds', plan.params.holdSeconds)} holds` : ''}
        </p>
      </div>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {plan.workout.blocks.map((b, i) => (
          <li key={i} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 min-w-0">
            <div className="min-w-0">
              <div className="font-medium">{settings.discreet ? `Part ${i + 1}` : b.name}</div>
              {!settings.discreet && <div className="text-sm text-ink-3 line-clamp-2">{EXERCISE_BY_ID[b.exerciseId].summary}</div>}
            </div>
            <div className="text-sm text-ink-2 tabular shrink-0 text-right">
              {b.sets > 1 ? `${b.sets} × ` : ''}
              {b.repsPerSet} {b.exerciseId === 'pyramid' ? 'round' : 'reps'}
              {b.holdSeconds > 0 && b.exerciseId !== 'pyramid' && <div className="text-xs text-ink-3">{b.holdSeconds}s holds</div>}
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
            Voice guide
          </Chip>
        )}
        <Chip on={settings.discreet} onClick={() => updateSettings({ discreet: !settings.discreet })}>
          Discreet
        </Chip>
        <Chip on={settings.keepRunningInBackground} onClick={() => updateSettings({ keepRunningInBackground: !settings.keepRunningInBackground })}>
          Screen-off audio
        </Chip>
      </div>
      <p className="text-sm text-ink-2 mt-5">
        You don't need to read during the workout. Turn on <strong className="text-ink">Voice guide</strong> and it tells you when to squeeze and when to let go.
        The screen glows <span className="text-[#a78bfa]">violet</span> when you squeeze and <span className="text-accent">teal</span> when you let go.
      </p>
      <p className="text-xs text-ink-3 mt-2">Keep breathing. Keep your bum, legs and belly relaxed. Stop if anything hurts.</p>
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

/** Shown when most of a session was skipped: nothing is saved and nothing is earned. */
function TooLittleView({ result, onRetry, onHome }: { result: PlayerResult; onRetry: () => void; onHome: () => void }) {
  const done = result.sets.reduce((a, x) => a + Math.min(x.completedReps, x.targetReps), 0)
  const planned = result.sets.reduce((a, x) => a + x.targetReps, 0)
  const needed = Math.ceil(planned * TRAINING.countAtRepShare)
  return (
    <div className="mx-auto w-full max-w-md px-5 pt-safe pb-safe flex flex-col min-h-dvh">
      <div className="flex justify-end pt-3 -mx-2">
        <AccountBadge />
      </div>
      <div className="flex-1 flex flex-col justify-center text-center">
        <div className="mx-auto size-16 rounded-full bg-surface-2 grid place-items-center">
          <Icon name="skip" size={28} className="text-ink-3" />
        </div>
        <h1 className="font-display text-[2rem] leading-tight mt-5">This one didn't count</h1>
        <p className="text-ink-2 mt-3">
          You did {done} of {planned} reps. Most of the session was skipped, so it wasn't saved and didn't earn XP or keep your streak.
        </p>
        <p className="text-ink-3 text-sm mt-3">A session counts once you do at least {needed} reps. Finish {Math.ceil(planned * TRAINING.completeAtRepShare)} or more for a full, clean session.</p>
      </div>
      <div className="grid gap-2.5 pb-4">
        <Button block size="lg" onClick={onRetry}>
          Start again
        </Button>
        <Button block variant="secondary" onClick={onHome}>
          Back to Today
        </Button>
      </div>
    </div>
  )
}

/** Full-screen colour wash: violet while squeezing, teal while letting go. */
function ToneGlow({ tone, paused }: { tone: 'tight' | 'loose' | 'rest'; paused: boolean }) {
  const layer = 'absolute inset-0 pointer-events-none transition-opacity duration-500'
  return (
    <div aria-hidden="true">
      <div className={layer} style={{ opacity: !paused && tone === 'tight' ? 1 : 0, background: 'radial-gradient(circle at 50% 38%, rgb(139 92 246 / 0.32), transparent 68%)' }} />
      <div className={layer} style={{ opacity: !paused && tone === 'loose' ? 1 : 0, background: 'radial-gradient(circle at 50% 38%, rgb(45 212 191 / 0.2), transparent 68%)' }} />
    </div>
  )
}
