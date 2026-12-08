import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BaselineTest, type BaselineResult } from '@/components/BaselineTest'
import { Disclaimer } from '@/components/Disclaimer'
import { Button, Icon, IconButton, Toggle } from '@/components/ui'
import { completeOnboarding, updateSettings } from '@/data/actions'
import { useSettings } from '@/data/store'
import { PROGRAM_BY_ID } from '@/domain/programs'
import type { ProgramId } from '@/domain/types'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'

const LESSONS = [
  {
    title: 'Find the right muscles',
    body: 'Imagine stopping yourself passing wind and, at the same time, stopping the flow of urine. That gentle inward lift is your pelvic floor.',
  },
  {
    title: 'Never practise while urinating',
    body: 'Stopping your flow is only a way to find the muscles once. Doing it regularly can stop your bladder emptying properly.',
  },
  {
    title: 'Always fully let go',
    body: 'Relaxing is half the exercise. After every squeeze, release completely, for at least as long as you held.',
  },
  {
    title: 'Breathe normally',
    body: "Don't hold your breath. Breathe out as you lift and in as you let go. The orb will guide you.",
  },
  {
    title: 'Keep everything else soft',
    body: "Your glutes, thighs and belly shouldn't clench. If they do, use a lighter squeeze. Quality beats force.",
  },
]

const GOALS: Array<{ id: ProgramId; title: string; body: string }> = [
  { id: 'beginner', title: 'General strength', body: 'New to this, or want better bladder control and confidence.' },
  { id: 'postpartum', title: 'After pregnancy', body: 'A gentle return. Check with your clinician first.' },
  { id: 'mens-health', title: "Men's health", body: 'Control, endurance and post-void dribble.' },
  { id: 'relaxation', title: 'Tightness or discomfort', body: 'Pain, tension or difficulty relaxing. Focus on release.' },
  { id: 'intermediate', title: 'Already training', body: 'You know the basics and want a stronger program.' },
]

type StepId = 'welcome' | 'learn' | 'safety' | 'goal' | 'baseline' | 'reminders'
const ORDER: StepId[] = ['welcome', 'learn', 'safety', 'goal', 'baseline', 'reminders']

export default function OnboardingPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const [step, setStep] = useState<StepId>('welcome')
  const [lesson, setLesson] = useState(0)
  const [accepted, setAccepted] = useState(false)
  const [goal, setGoal] = useState<ProgramId>('beginner')
  const [baseline, setBaseline] = useState<BaselineResult | undefined>()
  const [pushState, setPushState] = useState<'idle' | 'on' | 'denied'>('idle')

  const idx = ORDER.indexOf(step)
  const next = () => setStep(ORDER[Math.min(ORDER.length - 1, idx + 1)])
  const back = () => (step === 'learn' && lesson > 0 ? setLesson(lesson - 1) : setStep(ORDER[Math.max(0, idx - 1)]))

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
        <span className="w-11" />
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
                  Train your <span className="text-gradient">floor</span>
                </h1>
                <p className="text-ink-2 mt-3 max-w-xs">A few calm minutes a day. Guided breathing, gentle progression and progress you can see.</p>
              </div>
              <div className="grid gap-2.5 pt-6">
                <Button size="lg" onClick={next}>
                  Get started
                </Button>
                {platform.auth.available && (
                  <Button size="lg" variant="secondary" onClick={() => platform.auth.signIn()}>
                    {platform.auth.methodLabel}
                  </Button>
                )}
                <p className="text-xs text-ink-3 text-center mt-1">
                  {platform.auth.available
                    ? 'Starting as a guest keeps everything on this device. You can sign in later and keep your data.'
                    : 'Your data stays on this device.'}
                </p>
              </div>
            </>
          )}

          {step === 'learn' && (
            <>
              <div className="flex-1 flex flex-col justify-center">
                <p className="text-xs uppercase tracking-[0.18em] text-ink-3">
                  The basics · {lesson + 1} of {LESSONS.length}
                </p>
                <h2 className="font-display text-[2.2rem] leading-tight mt-3">{LESSONS[lesson].title}</h2>
                <p className="text-ink-2 mt-4 text-lg leading-relaxed">{LESSONS[lesson].body}</p>
              </div>
              <Button size="lg" className="mt-6" onClick={() => (lesson < LESSONS.length - 1 ? setLesson(lesson + 1) : next())}>
                {lesson < LESSONS.length - 1 ? 'Next' : 'Got it'}
              </Button>
            </>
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
                <h2 className="font-display text-[2.2rem] leading-tight">What brings you here?</h2>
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
                  <p className="text-ink-2 mt-3">The Release program starts gently and builds relaxation, not strength. You can take the baseline test later.</p>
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
                <p className="text-ink-2 mt-2">Short sessions spread through the day work best. We suggest three.</p>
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
                  {platform.notifications.limitation ?? 'Push reminders sync once you sign in.'} You'll also see a reminder banner in the app, and you can add
                  reminders to your calendar in Settings.
                </p>
                <div className="mt-4 rounded-2xl border border-line bg-surface px-4">
                  <Toggle
                    label="Discreet mode"
                    description="No words during workouts, and a neutral app name and icon."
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
