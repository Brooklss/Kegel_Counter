import { motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { coach } from '@/audio/coach'
import { Badge, Button, Card, Icon, IconButton, Page, PageHeader, SectionTitle, Segmented, Sheet, Stat, Toggle } from '@/components/ui'
import { deletePracticeSession, savePracticeSession, updatePracticeSettings, usePractice } from '@/data/practice'
import { useLocked, useRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
import {
  AROUSAL_ZONES,
  practiceStats,
  SLOW_START_TIPS,
  type PaceQuality,
  type ResponseLevel,
} from '@/domain/practice'
import { pad2 } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { LockScreen } from './quit/LockScreen'
import { StoryLibrary } from './practice/StoryLibrary'

type SubTab = 'practice' | 'read' | 'log'
type Stage = 'intro' | 'warmup' | 'active' | 'paused-reset' | 'rate' | 'done'

const WARMUP_OPTS = [0, 60, 90, 120]
const PAUSE_OPTS = [25, 35, 45, 60]

const fmtClock = (sec: number) => `${pad2(Math.floor(sec / 60))}:${pad2(Math.floor(sec % 60))}`

const COACHING_CUES = [
  'Light grip, slow pace. Keep glutes, legs, and belly soft.',
  'Breathe slowly into your belly—don’t hold your breath.',
  'Notice 6–7/10 early. Pause before you reach the edge.',
  'Stay with warmth and sensation—no mental porn replays.',
]

export default function PracticePage() {
  const navigate = useNavigate()
  const state = useAppState()
  const practice = usePractice()
  const recovery = useRecovery()
  const locked = useLocked()
  const reduced = useReducedMotion() ?? false
  const discreet = state.settings.discreet
  const [params, setParams] = useSearchParams()

  const paramTab = params.get('tab') as SubTab | null
  const tab: SubTab = paramTab === 'read' || paramTab === 'log' ? paramTab : 'practice'
  const setTab = (t: SubTab) => setParams(t === 'practice' ? {} : { tab: t }, { replace: true })

  const [stage, setStage] = useState<Stage>('intro')
  const [warmupLeft, setWarmupLeft] = useState(practice.warmupSeconds)
  const [activeSec, setActiveSec] = useState(0)
  const [totalSec, setTotalSec] = useState(0)
  const [plateaus, setPlateaus] = useState(0)
  const [pauseLeft, setPauseLeft] = useState(practice.pauseSeconds)
  const [pauseTarget, setPauseTarget] = useState(practice.pauseSeconds)
  const [readerOpen, setReaderOpen] = useState(false)
  const [tipsOpen, setTipsOpen] = useState(false)
  const [soundOn, setSoundOn] = useState(true)

  // Post-session rating state
  const [response, setResponse] = useState<ResponseLevel>('partial')
  const [pace, setPace] = useState<PaceQuality>('light')
  const [pornFree, setPornFree] = useState(true)
  const [note, setNote] = useState('')
  const [earnedXp, setEarnedXp] = useState(false)

  // Breathing orb motion for warmup & pause-reset
  const breath = useMotionValue(0)
  const orbScale = useTransform(breath, [0, 1], reduced ? [1, 1] : [0.85, 1.12])
  const orbGlow = useTransform(breath, [0, 1], [0.22, 0.72])
  const soundRef = useRef(soundOn)
  soundRef.current = soundOn

  const startSession = (withWarmup: boolean) => {
    coach.unlock()
    setActiveSec(0)
    setTotalSec(0)
    setPlateaus(0)
    setResponse('partial')
    setPace('light')
    setPornFree(true)
    setNote('')
    setEarnedXp(false)
    if (withWarmup && practice.warmupSeconds > 0) {
      setWarmupLeft(practice.warmupSeconds)
      setStage('warmup')
    } else {
      setStage('active')
    }
  }

  // Main live timer loop for warmup / active / paused-reset
  useEffect(() => {
    if (stage !== 'warmup' && stage !== 'active' && stage !== 'paused-reset') return
    let last = performance.now()
    let raf = 0
    let accSec = 0
    let breathElapsed = 0

    const tick = (now: number) => {
      const dt = Math.min(0.5, Math.max(0, (now - last) / 1000))
      last = now
      accSec += dt
      breathElapsed += dt

      // 10s cycle: 4s inhale/drop -> 6s slow exhale
      const cyc = breathElapsed % 10
      const target = cyc < 4 ? cyc / 4 : 1 - (cyc - 4) / 6
      breath.set(0.5 - Math.cos(Math.PI * Math.max(0, Math.min(1, target))) / 2)

      if (accSec >= 1) {
        const whole = Math.floor(accSec)
        accSec -= whole
        setTotalSec((t) => t + whole)

        if (stage === 'warmup') {
          setWarmupLeft((w) => {
            const next = Math.max(0, w - whole)
            if (next === 0) {
              if (soundRef.current) {
                coach.volume = state.settings.volume
                coach.tone('squeeze')
                if (state.settings.haptics) platform.haptics.play('squeeze')
              }
              setStage('active')
            }
            return next
          })
        } else if (stage === 'active') {
          setActiveSec((a) => a + whole)
        } else if (stage === 'paused-reset') {
          setPauseLeft((p) => {
            const next = Math.max(0, p - whole)
            if (p > 0 && next === 0 && soundRef.current) {
              coach.volume = state.settings.volume
              coach.tone('done')
              if (state.settings.haptics) platform.haptics.play('done')
            }
            return next
          })
        }
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage, breath, state.settings.haptics, state.settings.volume])

  const triggerPause = () => {
    if (soundOn) {
      coach.volume = state.settings.volume
      coach.tone('release')
      if (state.settings.haptics) platform.haptics.play('release')
    }
    setPauseTarget(practice.pauseSeconds)
    setPauseLeft(practice.pauseSeconds)
    setStage('paused-reset')
  }

  const resumeActive = () => {
    if (soundOn) {
      coach.volume = state.settings.volume
      coach.tone('squeeze')
      if (state.settings.haptics) platform.haptics.play('squeeze')
    }
    setPlateaus((n) => n + 1)
    setStage('active')
  }

  // Spacebar shortcut during live stages
  useEffect(() => {
    if (stage !== 'active' && stage !== 'paused-reset') return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || readerOpen) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (stage === 'active') triggerPause()
        else resumeActive()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const stats = useMemo(() => practiceStats(practice.sessions), [practice.sessions])

  if (locked) return <LockScreen discreet={discreet} />

  const isLive = stage === 'warmup' || stage === 'active' || stage === 'paused-reset'
  const strictReboot = recovery.enabled && recovery.goal === 'porn-mo'
  const title = discreet ? 'Pacing practice' : 'Start-Stop practice'
  const subtitle = discreet
    ? 'Calm warm-up, steady pacing, and saved reading.'
    : 'Build real stamina under arousal, reverse death-grip, and warm up without porn.'

  // Live fullscreen practice view
  if (isLive) {
    const cue = COACHING_CUES[Math.floor(activeSec / 25) % COACHING_CUES.length]
    return (
      <div className="fixed inset-0 z-40 bg-bg flex flex-col pt-safe pb-safe overflow-y-auto">
        <div className="flex items-center justify-between px-3 h-14 max-w-2xl w-full mx-auto shrink-0">
          <IconButton label="Finish session" onClick={() => setStage('rate')}>
            <Icon name="close" />
          </IconButton>
          <div className="flex items-center gap-2">
            <Badge tone="accent" className="tabular">
              Active {fmtClock(activeSec)}
            </Badge>
            <Badge className="tabular">{plateaus} pauses</Badge>
          </div>
          <div className="flex items-center gap-1">
            <IconButton label="Open reading aid" onClick={() => setReaderOpen(true)}>
              <Icon name="book" size={19} />
            </IconButton>
            <IconButton label={soundOn ? 'Mute cues' : 'Play cues'} onClick={() => setSoundOn((v) => !v)}>
              <Icon name="volume" className={cx(!soundOn && 'opacity-40')} />
            </IconButton>
          </div>
        </div>

        <main className="flex-1 max-w-md w-full mx-auto px-5 pb-6 flex flex-col items-center justify-center text-center">
          {stage === 'warmup' && (
            <>
              <div className="relative size-52 grid place-items-center mb-4 select-none">
                <motion.div className="absolute inset-4 rounded-full bg-accent-gradient blur-3xl" style={{ opacity: orbGlow, scale: orbScale }} />
                <motion.div className="relative size-36 rounded-full bg-accent-gradient grid place-items-center" style={{ scale: orbScale }}>
                  <span className="font-display text-4xl text-white tabular">{warmupLeft}</span>
                </motion.div>
              </div>
              <Badge tone="good">Warm-up · No pressure</Badge>
              <h1 className="font-display text-3xl mt-3">Relax &amp; drop your pelvic floor</h1>
              <p className="text-sm text-ink-2 mt-2">
                Slow belly breaths in, long exhales out. Warm hands, light touch, zero pressure to get fully hard right away.
              </p>
              <div className="w-full grid gap-2.5 mt-7">
                <Button size="lg" onClick={() => setStage('active')}>
                  I’m ready — start active timer
                </Button>
                <Button variant="secondary" onClick={() => setReaderOpen(true)}>
                  <Icon name="book" size={17} /> Open reading aid
                </Button>
                <Button variant="ghost" onClick={() => navigate('/play')}>
                  Not feeling it today? Switch to Floor session
                </Button>
              </div>
            </>
          )}

          {stage === 'active' && (
            <>
              <div className="text-xs uppercase tracking-[0.16em] text-ink-3">Active pacing</div>
              <div className="font-display text-6xl tabular mt-2">{fmtClock(activeSec)}</div>
              <p className="text-sm text-ink-2 mt-3 min-h-10 max-w-xs">{cue}</p>

              <div className="w-full mt-6">
                <button
                  type="button"
                  onClick={triggerPause}
                  className="w-full py-7 px-6 rounded-[1.75rem] bg-accent-gradient text-on-accent shadow-[0_12px_40px_-12px_var(--accent-b)] active:scale-[0.98] transition-transform"
                >
                  <span className="block font-display text-2xl">At 7/10 — Pause &amp; Drop</span>
                  <span className="block text-xs opacity-85 mt-1">Tap when you feel buildup (Spacebar also pauses)</span>
                </button>
              </div>

              <div className="w-full grid grid-cols-2 gap-2.5 mt-4">
                <Button variant="secondary" onClick={() => setReaderOpen(true)}>
                  <Icon name="book" size={17} /> Read story
                </Button>
                <Button variant="secondary" onClick={() => setStage('rate')}>
                  Finish &amp; log
                </Button>
              </div>
              <button
                type="button"
                onClick={() => setStage('intro')}
                className="mt-5 text-xs text-ink-3 hover:text-ink-2"
              >
                Discard without saving
              </button>
            </>
          )}

          {stage === 'paused-reset' && (
            <>
              <div className="relative size-52 grid place-items-center mb-4 select-none">
                <motion.div className="absolute inset-4 rounded-full bg-[#7dd3fc] blur-3xl" style={{ opacity: orbGlow, scale: orbScale }} />
                <motion.div className="relative size-36 rounded-full bg-surface-2 border-2 border-accent grid place-items-center" style={{ scale: orbScale }}>
                  <span className="font-display text-4xl text-ink tabular">{pauseLeft}</span>
                </motion.div>
              </div>
              <Badge tone="accent">Pause #{plateaus + 1} · {pauseTarget}s reset</Badge>
              <h1 className="font-display text-3xl mt-3">Hands off &amp; drop</h1>
              <p className="text-sm text-ink-2 mt-2">
                Let go completely. Breathe in deep so your pelvic floor drops, then exhale slowly until the wave drops back to ~4/10.
              </p>

              <div className="w-full grid gap-2.5 mt-7">
                <Button size="lg" onClick={resumeActive}>
                  {pauseLeft === 0 ? 'Ready — Resume pacing' : 'Cooled down — Resume early'}
                </Button>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setPauseLeft((p) => p + 15)
                      setPauseTarget((t) => t + 15)
                    }}
                  >
                    +15s wait
                  </Button>
                  <Button variant="secondary" onClick={() => setStage('rate')}>
                    Finish &amp; log
                  </Button>
                </div>
              </div>
            </>
          )}
        </main>

        <Sheet open={readerOpen} onClose={() => setReaderOpen(false)} title={discreet ? 'Reading' : 'Slow reading aid'}>
          <StoryLibrary stories={practice.stories} discreet={discreet} compact />
        </Sheet>
      </div>
    )
  }

  // Post-session rating & summary
  if (stage === 'rate' || stage === 'done') {
    const save = () => {
      const qualifies = pornFree && activeSec >= 120
      savePracticeSession({
        at: new Date().toISOString(),
        activeSeconds: activeSec,
        totalSeconds: totalSec,
        plateaus,
        response,
        pace,
        pornFree,
        note: note.trim() || undefined,
      })
      setEarnedXp(qualifies)
      setStage('done')
    }

    return (
      <Page size="narrow">
        <PageHeader title={stage === 'done' ? 'Session saved' : 'How did that go?'} />
        {stage === 'rate' ? (
          <>
            <Card className="grid grid-cols-3 gap-3 mb-5 text-center">
              <div>
                <div className="text-xs text-ink-3">Active</div>
                <div className="font-display text-2xl tabular mt-0.5">{fmtClock(activeSec)}</div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Pauses</div>
                <div className="font-display text-2xl tabular mt-0.5">{plateaus}</div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Total</div>
                <div className="font-display text-2xl tabular mt-0.5">{fmtClock(totalSec)}</div>
              </div>
            </Card>

            <div className="grid gap-4">
              <div>
                <div className="text-xs text-ink-3 mb-2">{discreet ? 'Response level' : 'Erection response'}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { v: 'soft', label: discreet ? 'Low' : 'Soft / warm-up' },
                      { v: 'partial', label: 'Partial' },
                      { v: 'firm', label: 'Firm' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      onClick={() => setResponse(o.v)}
                      className={cx(
                        'h-11 rounded-xl border text-xs font-medium',
                        response === o.v ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3',
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs text-ink-3 mb-2">Grip &amp; pace</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { v: 'light', label: 'Light & slow' },
                      { v: 'medium', label: 'Medium' },
                      { v: 'rushed', label: 'Rushed / tight' },
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      onClick={() => setPace(o.v)}
                      className={cx(
                        'h-11 rounded-xl border text-xs font-medium',
                        pace === o.v ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3',
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <Card className="py-1">
                <Toggle
                  label={discreet ? 'Kept screen-free' : 'No porn or porn memories'}
                  description="Awards +20 XP once a day for mindful practice (2+ min)."
                  checked={pornFree}
                  onChange={setPornFree}
                />
              </Card>

              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Anything worth noting? (optional)"
                className="w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink placeholder:text-ink-3"
              />

              <div className="grid gap-2 mt-2">
                <Button size="lg" onClick={save}>
                  Save session
                </Button>
                <Button variant="ghost" onClick={() => setStage('intro')}>
                  Discard
                </Button>
              </div>
            </div>
          </>
        ) : (
          <Card className="p-6 text-center">
            {earnedXp && <Badge tone="good">+20 XP earned</Badge>}
            <h2 className="font-display text-2xl mt-3">
              {fmtClock(activeSec)} practiced · {plateaus} {plateaus === 1 ? 'pause' : 'pauses'}
            </h2>
            <p className="text-sm text-ink-2 mt-2">
              {response === 'soft'
                ? 'Warm-up and soft-touch sessions still build nervous-system calm and gentle sensitivity—zero force needed.'
                : pace === 'rushed'
                  ? 'Next time try pausing earlier around 6/10 and loosening your grip.'
                  : 'Steady pacing without screens trains lasting real-world control.'}
            </p>
            <div className="grid gap-2.5 mt-6">
              <Button
                size="lg"
                onClick={() => {
                  setStage('intro')
                  setTab('log')
                }}
              >
                View practice log
              </Button>
              <Button variant="secondary" onClick={() => navigate('/')}>
                Back to Today
              </Button>
            </div>
          </Card>
        )}
      </Page>
    )
  }

  return (
    <Page size="wide">
      <PageHeader back title={title} subtitle={subtitle} />

      <Segmented
        label="Practice views"
        value={tab}
        onChange={setTab}
        className="mb-5 max-w-sm"
        options={[
          { value: 'practice', label: 'Practice' },
          { value: 'read', label: 'Read' },
          { value: 'log', label: 'Log' },
        ]}
      />

      {tab === 'practice' && (
        <>
          {strictReboot && (
            <Card className="mb-4 border-warn/40">
              <div className="flex items-start gap-3">
                <Icon name="shield" className="text-warn shrink-0 mt-0.5" />
                <div className="text-sm text-ink-2">
                  <div className="font-medium text-ink">You’re in Strict Reboot mode (no porn or masturbation)</div>
                  <p className="mt-1">
                    You can still use the <strong>Warm-up breathing &amp; reading</strong> or switch to a <strong>Floor pelvic-drop session</strong>, or change your goal in{' '}
                    <Link to="/quit?tab=plan" className="text-accent underline underline-offset-4">
                      Quit → Plan
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </Card>
          )}

          <div className="lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-4 lg:items-start">
            <Card tone="accent" className="p-6">
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge tone="accent">Arousal scale 1–10</Badge>
                <Badge tone="good">+20 XP / day</Badge>
              </div>
              <h2 className="font-display text-2xl">Build control under real sensation</h2>
              <p className="text-sm text-ink-2 mt-1.5">
                Start slow with a calm warm-up, stop at 7/10 before the point of no return, drop your pelvic floor, and repeat.
              </p>

              {/* Settings chips */}
              <div className="mt-5 grid gap-3">
                <div>
                  <div className="text-xs text-ink-3 mb-1.5">Warm-up breathing</div>
                  <div className="flex flex-wrap gap-1.5">
                    {WARMUP_OPTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updatePracticeSettings({ warmupSeconds: s })}
                        className={cx(
                          'h-8 px-3 rounded-full text-xs border tabular',
                          practice.warmupSeconds === s ? 'bg-surface-2 border-accent/60 text-ink font-medium' : 'border-line text-ink-3',
                        )}
                      >
                        {s === 0 ? 'Off' : `${s}s`}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-3 mb-1.5">Pause &amp; drop duration</div>
                  <div className="flex flex-wrap gap-1.5">
                    {PAUSE_OPTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updatePracticeSettings({ pauseSeconds: s })}
                        className={cx(
                          'h-8 px-3 rounded-full text-xs border tabular',
                          practice.pauseSeconds === s ? 'bg-surface-2 border-accent/60 text-ink font-medium' : 'border-line text-ink-3',
                        )}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-2.5 mt-6">
                <Button size="lg" block onClick={() => startSession(true)}>
                  <Icon name="play" size={18} /> {practice.warmupSeconds > 0 ? 'Start with warm-up' : 'Start practice'}
                </Button>
                {practice.warmupSeconds > 0 && (
                  <Button variant="secondary" block onClick={() => startSession(false)}>
                    Skip warm-up
                  </Button>
                )}
              </div>
            </Card>

            <div className="grid gap-3 mt-3 lg:mt-0">
              <Card>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-medium">Hard to get started without porn?</h3>
                    <p className="text-xs text-ink-3 mt-0.5">Normal during reboot or stress. Zero force needed.</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setTipsOpen((v) => !v)}>
                    {tipsOpen ? 'Hide' : 'Tips'}
                  </Button>
                </div>
                {tipsOpen && (
                  <ul className="mt-4 grid gap-3 border-t border-line/60 pt-3">
                    {SLOW_START_TIPS.map((t) => (
                      <li key={t.title} className="text-xs">
                        <div className="font-medium text-ink">{t.title}</div>
                        <p className="text-ink-2 mt-0.5">{t.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2 mt-4">
                  <Button size="sm" variant="secondary" onClick={() => setTab('read')}>
                    <Icon name="book" size={15} /> Open reading aid
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => navigate('/play')}>
                    Do Floor Kegel session instead
                  </Button>
                </div>
              </Card>

              <Card>
                <h3 className="font-medium mb-3">The 1–10 Arousal Scale</h3>
                <ul className="grid gap-2.5">
                  {AROUSAL_ZONES.map((z) => (
                    <li key={z.range} className="flex gap-3 text-xs">
                      <span className="w-10 shrink-0 font-semibold text-accent tabular">{z.range}</span>
                      <div>
                        <span className="font-medium text-ink">{z.name}: </span>
                        <span className="text-ink-2">{z.hint}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}

      {tab === 'read' && <StoryLibrary stories={practice.stories} discreet={discreet} />}

      {tab === 'log' && (
        <>
          <Card className="grid grid-cols-2 sm:grid-cols-4 gap-5">
            <Stat label="Sessions (30d)" value={stats.count} />
            <Stat label="Avg active" value={Math.round((stats.avgActiveSeconds / 60) * 10) / 10} decimals={1} unit="min" />
            <Stat label="Best active" value={Math.round((stats.bestActiveSeconds / 60) * 10) / 10} decimals={1} unit="min" />
            <Stat label="Avg pauses" value={stats.avgPlateaus} decimals={1} />
          </Card>

          <SectionTitle>History</SectionTitle>
          {practice.sessions.length === 0 ? (
            <Card>
              <p className="text-sm text-ink-3">No start-stop sessions logged yet.</p>
            </Card>
          ) : (
            <div className="grid gap-2">
              {[...practice.sessions]
                .sort((a, b) => b.at.localeCompare(a.at))
                .map((s) => (
                  <Card key={s.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-sm tabular">{fmtClock(s.activeSeconds)}</span>
                        <Badge tone="accent">{s.plateaus} pauses</Badge>
                        <Badge tone={s.response === 'firm' ? 'good' : 'default'}>
                          {s.response === 'firm' ? 'Firm' : s.response === 'partial' ? 'Partial' : 'Warm-up'}
                        </Badge>
                        <Badge>{s.pace === 'light' ? 'Light grip' : s.pace === 'medium' ? 'Medium' : 'Rushed'}</Badge>
                        {s.pornFree && <Badge tone="good">Porn-free</Badge>}
                      </div>
                      <div className="text-xs text-ink-3 mt-1">
                        {new Date(s.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                        {s.note ? ` · ${s.note}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePracticeSession(s.id)}
                      className="text-xs text-ink-3 hover:text-warn shrink-0"
                    >
                      Delete
                    </button>
                  </Card>
                ))}
            </div>
          )}
        </>
      )}
    </Page>
  )
}
