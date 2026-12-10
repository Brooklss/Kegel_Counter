import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { coach } from '@/audio/coach'
import { BaselineTest, type BaselineResult } from '@/components/BaselineTest'
import { AccountBadge } from '@/components/AccountBadge'
import { Disclaimer } from '@/components/Disclaimer'
import { Button, Icon, IconButton, Toggle } from '@/components/ui'
import { completeOnboarding, updateSettings } from '@/data/actions'
import { useAuth } from '@/data/auth'
import { store, useAppState, useSettings } from '@/data/store'
import { PROGRAM_BY_ID } from '@/domain/programs'
import type { CompiledWorkout, ProgramId, Step } from '@/domain/types'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { playStepCues } from '@/player/cues'
import { instructionFor } from '@/player/instructions'
import { Orb } from '@/player/Orb'
import { usePlayer } from '@/player/usePlayer'

const LESSONS = [
  {
    title: 'Find the right muscles',
    body: 'Imagine stopping your urine midstream. The muscles at the base of the penis tighten, the penis twitches slightly and the testicles lift. That squeeze is the target.',
  },
  {
    title: 'Why it matters in bed',
    body: 'These muscles squeeze the base of the penis to keep blood in an erection, and they control the ejaculatory reflex. Training them can help with firmness, stamina and control.',
  },
  {
    title: 'Only test it once while urinating',
    body: "Stopping your stream is just a way to find the muscles. Don't train while you pee: it can stop your bladder emptying properly.",
  },
  {
    title: 'Always fully let go',
    body: 'Relaxing is half the exercise. A floor that stays tight can cause pain and make you finish faster. After every squeeze, release completely, and do the reverse Kegels.',
  },
  {
    title: 'Keep everything else soft',
    body: "Breathe normally and don't clench your glutes, thighs or abs. If they join in, use a lighter squeeze. Quality beats force.",
  },
]

const GOALS: Array<{ id: ProgramId; title: string; body: string }> = [
  { id: 'beginner', title: 'New to Kegels', body: 'Learn to find and control the muscles, then build from there.' },
  { id: 'intermediate', title: 'Firmer erections', body: 'Rigidity and endurance: keep blood in an erection for longer.' },
  { id: 'mens-health', title: 'Last longer', body: 'Stamina and ejaculatory control: finish when you choose.' },
  { id: 'advanced', title: 'All of it, I already train', body: 'Rigidity, stamina and control together in one program.' },
  { id: 'relaxation', title: 'Tightness, pain or finishing very fast', body: 'Start by relaxing an over-tight floor. Focus on release.' },
]

type StepId = 'welcome' | 'learn' | 'safety' | 'goal' | 'baseline' | 'reminders'
const ORDER: StepId[] = ['welcome', 'learn', 'safety', 'goal', 'baseline', 'reminders']

export default function OnboardingPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const { onboarded } = useAppState()
  const { user } = useAuth()

  // A returning user whose account finished restoring goes straight to the dashboard.
  useEffect(() => {
    if (onboarded) navigate('/', { replace: true })
  }, [onboarded, navigate])
  const [step, setStep] = useState<StepId>('welcome')
  const [lesson, setLesson] = useState(0)
  const [accepted, setAccepted] = useState(false)
  const [goal, setGoal] = useState<ProgramId>('beginner')
  const [baseline, setBaseline] = useState<BaselineResult | undefined>()
  const [pushState, setPushState] = useState<'idle' | 'on' | 'denied'>('idle')
  const [previewing, setPreviewing] = useState(false)

  const idx = ORDER.indexOf(step)
  const next = () => setStep(ORDER[Math.min(ORDER.length - 1, idx + 1)])
  const back = () => {
    if (previewing) return setPreviewing(false)
    if (step === 'learn' && lesson > 0) setLesson(lesson - 1)
    else setStep(ORDER[Math.max(0, idx - 1)])
  }

  const finish = () => {
    completeOnboarding({ programId: goal, baseline })
    navigate('/', { replace: true })
  }

  return (
    <div className="mx-auto w-full max-w-md min-h-dvh px-5 pt-safe pb-safe flex flex-col">
      <div className="flex items-center justify-between h-14">
        {idx > 0 ? (
          <IconButton label="Back" onClick={back}>
            <Icon name="chevronLeft" />
          </IconButton>
        ) : (
          <span />
        )}
        <div className="flex gap-1.5" aria-label={`Step ${idx + 1} of ${ORDER.length}`}>
          {ORDER.map((s, i) => (
            <span key={s} className={cx('h-1 rounded-full transition-all', i <= idx ? 'w-5 bg-accent-gradient' : 'w-2.5 bg-line')} />
          ))}
        </div>
        <AccountBadge />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step + (step === 'learn' ? lesson : '')}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 flex flex-col"
        >
          {step === 'welcome' && (
            <>
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <div className="relative size-44 mb-10" aria-hidden="true">
                  <div className="absolute inset-0 rounded-full bg-accent-gradient blur-2xl opacity-50 orb-breathe" />
                  <div className="absolute inset-6 rounded-full bg-accent-gradient orb-breathe" />
                  <div className="absolute inset-[38%] rounded-full border border-white/30" />
                </div>
                <h1 className="font-display text-[2.6rem] leading-tight">
                  Stronger <span className="text-gradient">erections</span>, more control
                </h1>
                <p className="text-ink-2 mt-3 max-w-xs">
                  Guided pelvic-floor training for men. A few minutes a day, with every session built from how your last one went.
                </p>
              </div>
              <div className="grid gap-2.5 pt-6">
                <Button size="lg" onClick={next}>
                  Get started
                </Button>
                {platform.auth.available && !user && (
                  <Button size="lg" variant="secondary" onClick={() => platform.auth.signIn()}>
                    {platform.auth.methodLabel}
                  </Button>
                )}
                <p className="text-xs text-ink-3 text-center mt-1">
                  {user
                    ? `Signed in as ${user.email ?? user.name}. Your progress will sync to your account.`
                    : platform.auth.available
                      ? 'Already have an account? Sign in to pick up where you left off. Starting as a guest keeps everything on this device.'
                      : 'Your data stays on this device.'}
                </p>
              </div>
            </>
          )}

          {step === 'learn' && (
            previewing ? (
              <OrbPreview onDone={() => setPreviewing(false)} />
            ) : (
              <>
                <div className="flex-1 flex flex-col justify-center">
                  <p className="text-xs uppercase tracking-[0.18em] text-ink-3">
                    The basics · {lesson + 1} of {LESSONS.length}
                  </p>
                  <h2 className="font-display text-[2.2rem] leading-tight mt-3">{LESSONS[lesson].title}</h2>
                  <p className="text-ink-2 mt-4 text-lg leading-relaxed">{LESSONS[lesson].body}</p>
                </div>
                <div className="grid gap-2.5 mt-6">
                  {lesson === LESSONS.length - 1 && (
                    <Button size="lg" variant="secondary" onClick={() => setPreviewing(true)}>
                      <Icon name="play" size={18} /> Try a 10-second preview
                    </Button>
                  )}
                  <Button size="lg" onClick={() => (lesson < LESSONS.length - 1 ? setLesson(lesson + 1) : next())}>
                    {lesson < LESSONS.length - 1 ? 'Next' : 'Got it'}
                  </Button>
                </div>
              </>
            )
          )}

          {step === 'safety' && (
            <>
              <div className="flex-1 pt-6">
                <h2 className="font-display text-[2.2rem] leading-tight">Before you begin</h2>
                <Disclaimer className="mt-5" />
                <label className="flex items-start gap-3 mt-6 cursor-pointer">
                  <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 size-5 accent-[var(--accent-a)]" />
                  <span className="text-sm text-ink-2">I understand this app is not medical advice, and I'll stop and seek help if I feel pain.</span>
                </label>
              </div>
              <Button size="lg" className="mt-6" disabled={!accepted} onClick={next}>
                Continue
              </Button>
            </>
          )}

          {step === 'goal' && (
            <>
              <div className="flex-1 pt-6">
                <h2 className="font-display text-[2.2rem] leading-tight">What's your main goal?</h2>
                <p className="text-ink-2 mt-2">We'll pick a program. You can change it any time.</p>
                <div role="radiogroup" aria-label="Your goal" className="grid gap-2.5 mt-6">
                  {GOALS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      role="radio"
                      aria-checked={goal === g.id}
                      onClick={() => setGoal(g.id)}
                      className={cx(
                        'rounded-2xl border px-4 py-3.5 text-left transition-colors',
                        goal === g.id ? 'border-transparent bg-surface-2 ring-2 ring-accent' : 'border-line bg-surface hover:bg-surface-2',
                      )}
                    >
                      <span className="block font-medium">{g.title}</span>
                      <span className="block text-sm text-ink-3 mt-0.5">{g.body}</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-ink-3 mt-4">
                  Program: <span className="text-ink-2">{PROGRAM_BY_ID[goal].name}</span>
                </p>
              </div>
              <Button size="lg" className="mt-6" onClick={next}>
                Continue
              </Button>
            </>
          )}

          {step === 'baseline' && (
            <div className="flex-1 flex flex-col justify-center py-6">
              {goal === 'relaxation' ? (
                <div className="text-center">
                  <h2 className="font-display text-2xl">No test needed</h2>
                  <p className="text-ink-2 mt-3">The Reset program starts gently and builds relaxation, not strength. You can take the baseline test later.</p>
                  <Button size="lg" className="mt-8" onClick={next}>
                    Continue
                  </Button>
                </div>
              ) : (
                <BaselineTest
                  onComplete={(r) => {
                    setBaseline(r)
                    next()
                  }}
                  onSkip={next}
                />
              )}
            </div>
          )}

          {step === 'reminders' && (
            <>
              <div className="flex-1 pt-6">
                <h2 className="font-display text-[2.2rem] leading-tight">Gentle reminders</h2>
                <p className="text-ink-2 mt-2">Short sessions, 2–3 times a day, work best. Pick the times that suit you.</p>
                <div className="mt-6 rounded-2xl border border-line bg-surface px-4 divide-y divide-line">
                  {settings.reminders.map((r) => (
                    <Toggle
                      key={r.id}
                      label={r.time}
                      description={r.id === 'morning' ? 'Morning' : r.id === 'midday' ? 'Midday' : 'Evening'}
                      checked={r.enabled}
                      onChange={(v) => updateSettings({ reminders: settings.reminders.map((x) => (x.id === r.id ? { ...x, enabled: v } : x)) })}
                    />
                  ))}
                </div>
                {platform.notifications.supported ? (
                  <Button
                    variant="secondary"
                    className="mt-4"
                    block
                    disabled={pushState === 'on'}
                    onClick={async () => {
                      const sub = await platform.notifications.subscribe()
                      setPushState(sub ? 'on' : 'denied')
                      if (sub) updateSettings({ pushEnabled: true })
                    }}
                  >
                    <Icon name="bell" size={18} />
                    {pushState === 'on' ? 'Notifications on' : pushState === 'denied' ? 'Notifications blocked' : 'Allow notifications'}
                  </Button>
                ) : null}
                <p className="text-xs text-ink-3 mt-3">
                  {platform.notifications.limitation ??
                    (user ? 'Push reminders are synced to your account.' : 'You can allow notifications now; sign in later or in Settings to schedule server push reminders.')}{' '}
                  You'll also see a reminder banner in the app, and you can add reminders to your calendar in Settings.
                </p>
                <div className="mt-4 rounded-2xl border border-line bg-surface px-4">
                  <Toggle
                    label="Discreet mode"
                    description="Neutral words during workouts, and a neutral app name and icon."
                    checked={settings.discreet}
                    onChange={(v) => updateSettings({ discreet: v })}
                  />
                </div>
              </div>
              <Button size="lg" className="mt-6" onClick={finish}>
                Start training
              </Button>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const PREVIEW_WORKOUT: CompiledWorkout = {
  blocks: [{ index: 0, exerciseId: 'slow-holds', name: 'Preview', sets: 1, repsPerSet: 1, holdSeconds: 3, steps: [], seconds: 10 }],
  steps: [
    { kind: 'contract', seconds: 1.5, from: 0, to: 1, label: 'Squeeze', sub: 'Preview', breath: 'out', cue: 'squeeze', blockIndex: 0, exerciseId: 'slow-holds', setIndex: 0, repIndex: 0, repEnd: false, tension: true },
    { kind: 'hold', seconds: 3, from: 1, to: 1, label: 'Hold', sub: 'Preview', breath: 'natural', cue: 'hold', blockIndex: 0, exerciseId: 'slow-holds', setIndex: 0, repIndex: 0, repEnd: false, tension: true },
    { kind: 'release', seconds: 3, from: 1, to: 0, label: 'Release', sub: 'Preview', breath: 'in', cue: 'release', blockIndex: 0, exerciseId: 'slow-holds', setIndex: 0, repIndex: 0, repEnd: true, tension: false },
    { kind: 'release', seconds: 2.5, from: 0, to: -0.6, label: 'Drop', sub: 'Preview', breath: 'in', cue: 'release', blockIndex: 0, exerciseId: 'reverse-kegel', setIndex: 0, repIndex: 0, repEnd: false, tension: false },
  ],
  totalSeconds: 10,
  tensionSeconds: 4.5,
  contractions: 1,
}

function OrbPreview({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion() ?? false
  const onEnter = useCallback((step: Step) => {
    playStepCues(step, store.get().settings, instructionFor(step, 'Preview', false).say)
  }, [])
  const player = usePlayer(PREVIEW_WORKOUT, onEnter, onDone)

  useEffect(() => {
    coach.unlock()
    player.start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const step = player.step
  const ins = step ? instructionFor(step, 'Preview', false) : null

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
      <Orb intensity={player.intensity} stepProgress={player.stepProgress} step={step} reduced={reduced}>
        <span className="font-display text-4xl tabular text-white/95 drop-shadow">{player.secondsLeft}</span>
      </Orb>
      <div className="mt-6 min-h-20">
        {ins && (
          <>
            <div className="font-display text-3xl">{ins.label}</div>
            <p className="text-ink-2 text-sm mt-2">{ins.cue}</p>
          </>
        )}
      </div>
      <Button variant="secondary" className="mt-6" onClick={onDone}>
        Back to basics
      </Button>
    </div>
  )
}
