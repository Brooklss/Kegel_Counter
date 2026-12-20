import { motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { coach } from '@/audio/coach'
import { AccountBadge } from '@/components/AccountBadge'
import { Badge, Button, Card, Icon, IconButton } from '@/components/ui'
import { useLocked, useRecovery, updateRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
import { SOS_ACTIONS } from '@/domain/recovery'
import { pad2 } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { quitCopy } from './quit/labels'
import { LockScreen } from './quit/LockScreen'
import { LogSlipSheet, LogUrgeSheet } from './quit/LogSheets'

interface BreathPhase {
  label: string
  hint: string
  discreetHint: string
  seconds: number
  from: number
  to: number
  cue: 'release' | 'hold' | 'rest'
}

const CYCLE: BreathPhase[] = [
  {
    label: 'Breathe in',
    hint: 'Slow belly breath in. Let your pelvic floor drop and soften.',
    discreetHint: 'Slow belly breath in. Let shoulders and muscles soften.',
    seconds: 4,
    from: 0,
    to: 1,
    cue: 'release',
  },
  {
    label: 'Hold gently',
    hint: 'Stay still. Notice the urge like a wave without fighting it.',
    discreetHint: 'Pause gently. Notice the thought without acting on it.',
    seconds: 4,
    from: 1,
    to: 1,
    cue: 'hold',
  },
  {
    label: 'Breathe out',
    hint: 'Long slow exhale. Drop your shoulders and unclench your jaw.',
    discreetHint: 'Long slow exhale. Relax your jaw and hands.',
    seconds: 6,
    from: 1,
    to: 0,
    cue: 'rest',
  },
]

export default function QuitSosPage() {
  const navigate = useNavigate()
  const state = useAppState()
  const recovery = useRecovery()
  const locked = useLocked()
  const reduced = useReducedMotion() ?? false
  const discreet = state.settings.discreet
  const copy = quitCopy(discreet)

  const [elapsedSec, setElapsedSec] = useState(0)
  const [phaseIndex, setPhaseIndex] = useState(0)
  const [phaseLeft, setPhaseLeft] = useState(CYCLE[0].seconds)
  const [soundOn, setSoundOn] = useState(false)
  const [doneActions, setDoneActions] = useState<string[]>([])
  const [reasonIdx, setReasonIdx] = useState(0)
  const [urgeOpen, setUrgeOpen] = useState(false)
  const [slipOpen, setSlipOpen] = useState(false)

  const progress = useMotionValue(0)
  const scale = useTransform(progress, [0, 1], reduced ? [1, 1] : [0.82, 1.12])
  const glow = useTransform(progress, [0, 1], [0.22, 0.72])
  const soundRef = useRef(soundOn)
  soundRef.current = soundOn

  useEffect(() => {
    if (locked) return
    const t0 = performance.now()
    let raf = 0
    let lastPhase = -1
    let lastLeft = -1
    let lastElapsed = -1
    const totalCycle = CYCLE.reduce((a, p) => a + p.seconds, 0)

    const tick = (now: number) => {
      const totalSec = (now - t0) / 1000
      const whole = Math.floor(totalSec)
      if (whole !== lastElapsed) {
        lastElapsed = whole
        setElapsedSec(whole)
      }
      const inCycle = totalSec % totalCycle
      let acc = 0
      let idx = 0
      for (let i = 0; i < CYCLE.length; i++) {
        if (inCycle < acc + CYCLE[i].seconds) {
          idx = i
          break
        }
        acc += CYCLE[i].seconds
      }
      const ph = CYCLE[idx]
      const localSec = inCycle - acc
      const p = Math.min(1, localSec / ph.seconds)
      const val = ph.from + (ph.to - ph.from) * (0.5 - Math.cos(Math.PI * p) / 2)
      progress.set(val)

      const left = Math.max(1, Math.ceil(ph.seconds - localSec))
      if (left !== lastLeft) {
        lastLeft = left
        setPhaseLeft(left)
      }
      if (idx !== lastPhase) {
        lastPhase = idx
        setPhaseIndex(idx)
        if (soundRef.current) {
          coach.volume = state.settings.volume
          coach.tone(ph.cue)
          if (state.settings.haptics) platform.haptics.play(ph.cue)
        }
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      platform.haptics.stop()
      coach.silence()
    }
  }, [locked, progress, state.settings.haptics, state.settings.volume])

  if (locked) return <LockScreen discreet={discreet} />

  const phase = CYCLE[phaseIndex]
  const mins = Math.floor(elapsedSec / 60)
  const secs = elapsedSec % 60
  const waveNote =
    elapsedSec >= 300
      ? 'Five minutes in. Most urges lose intensity right around now.'
      : elapsedSec >= 120
        ? 'Two minutes ridden out. Stay with the breath.'
        : 'Urges peak and fall like waves—usually within 3 to 10 minutes.'

  const toggleAction = (id: string) => setDoneActions((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]))

  const cleanPhone = recovery.partnerPhone.replace(/[^+\d]/g, '')
  const smsHref = cleanPhone
    ? `sms:${cleanPhone}?body=${encodeURIComponent(
        discreet
          ? 'Hey, checking in—having a tough focus moment, got a minute to chat?'
          : 'Hey, checking in—having a strong urge right now and riding it out. Got a minute to talk?',
      )}`
    : null

  return (
    <div className="min-h-dvh bg-bg flex flex-col pt-safe pb-safe">
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 h-14 max-w-2xl w-full mx-auto">
        <IconButton label="Close SOS" onClick={() => navigate('/quit')}>
          <Icon name="close" />
        </IconButton>
        <div className="flex items-center gap-2">
          <Badge tone="accent" className="tabular">
            {pad2(mins)}:{pad2(secs)} elapsed
          </Badge>
        </div>
        <div className="flex items-center gap-1">
          <IconButton
            label={soundOn ? 'Mute breath cues' : 'Play breath cues'}
            onClick={() => {
              const next = !soundOn
              if (next) coach.unlock()
              setSoundOn(next)
            }}
          >
            <Icon name="volume" className={cx(!soundOn && 'opacity-40')} />
          </IconButton>
          <AccountBadge />
        </div>
      </div>

      <main className="flex-1 w-full max-w-xl mx-auto px-5 pb-8 pt-2 flex flex-col items-center">
        {/* Breathing orb */}
        <div className="relative size-56 grid place-items-center my-2 select-none" aria-live="off">
          <motion.div className="absolute inset-4 rounded-full bg-accent-gradient blur-3xl" style={{ opacity: glow, scale }} />
          <motion.div className="relative size-40 rounded-full bg-accent-gradient grid place-items-center shadow-2xl" style={{ scale }}>
            <div className="absolute inset-[18%] rounded-full border border-white/25" />
            <span className="relative font-display text-5xl text-white tabular drop-shadow">{phaseLeft}</span>
          </motion.div>
        </div>

        <div className="text-center max-w-sm mt-1">
          <h1 className="font-display text-3xl leading-tight">{phase.label}</h1>
          <p className="text-ink-2 text-sm mt-1.5">{discreet ? phase.discreetHint : phase.hint}</p>
          <p className="text-xs text-ink-3 mt-2">{waveNote}</p>
        </div>

        {/* Personal anchor: reasons / letter / plans */}
        {(recovery.reasons.length > 0 || recovery.letter || recovery.plans.length > 0) && (
          <Card tone="accent" className="w-full mt-6">
            {recovery.reasons.length > 0 && !discreet && (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-3">Remember why you started</div>
                  <p className="font-display text-xl mt-1">“{recovery.reasons[reasonIdx % recovery.reasons.length]}”</p>
                </div>
                {recovery.reasons.length > 1 && (
                  <button type="button" onClick={() => setReasonIdx((i) => i + 1)} className="text-xs text-accent shrink-0">
                    Next
                  </button>
                )}
              </div>
            )}
            {recovery.letter && (
              <div className={cx(recovery.reasons.length > 0 && !discreet && 'mt-3 pt-3 border-t border-line/60')}>
                <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-3">From you</div>
                <p className="text-sm text-ink-2 mt-1 whitespace-pre-line">{recovery.letter}</p>
              </div>
            )}
            {recovery.plans.length > 0 && (
              <div className={cx((recovery.reasons.length > 0 || recovery.letter) && 'mt-3 pt-3 border-t border-line/60')}>
                <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-3">Your If-Then plan</div>
                <ul className="mt-1.5 grid gap-1 text-xs text-ink-2">
                  {recovery.plans.slice(0, 3).map((p) => (
                    <li key={p.id}>
                      When {p.when} → <strong className="text-ink">{p.then}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}

        {/* Pattern interrupts */}
        <Card className="w-full mt-4">
          <div className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-3 mb-2.5">Change your state right now</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {SOS_ACTIONS.map((a) => {
              const checked = doneActions.includes(a.id)
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAction(a.id)}
                  className={cx(
                    'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors',
                    checked ? 'border-good/50 bg-good/10 text-ink line-through' : 'border-line bg-surface-2/60 text-ink-2 hover:bg-surface-2',
                  )}
                >
                  <Icon name="check" size={14} className={checked ? 'text-good shrink-0' : 'text-ink-3/40 shrink-0'} />
                  <span>{a.label}</span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-line/60">
            <Button size="sm" variant="secondary" className="flex-1" onClick={() => navigate('/play')}>
              <Icon name="play" size={14} /> {discreet ? 'Start short session' : 'Channel into Floor session'}
            </Button>
            {smsHref && (
              <a
                href={smsHref}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-sm rounded-xl bg-surface-2 text-ink border border-line hover:bg-surface font-medium"
              >
                <Icon name="phone" size={14} /> Text {recovery.partnerName || 'partner'}
              </a>
            )}
          </div>
        </Card>

        {/* Outcome actions */}
        <div className="w-full grid gap-2.5 mt-6">
          <Button size="lg" block onClick={() => setUrgeOpen(true)}>
            <Icon name="check" size={18} /> The {copy.urgeNoun} passed (+10 XP)
          </Button>
          <Button size="md" variant="ghost" block onClick={() => setSlipOpen(true)}>
            I {discreet ? 'had a setback' : 'slipped'}
          </Button>
        </div>
      </main>

      <LogUrgeSheet
        open={urgeOpen}
        sos
        discreet={discreet}
        onClose={() => setUrgeOpen(false)}
        onSaved={() => {
          if (!recovery.enabled) updateRecovery({ enabled: true })
          navigate('/quit', { replace: true })
        }}
      />
      <LogSlipSheet
        open={slipOpen}
        discreet={discreet}
        onClose={() => setSlipOpen(false)}
        onSaved={() => {
          if (!recovery.enabled) updateRecovery({ enabled: true })
          navigate('/quit', { replace: true })
        }}
      />
    </div>
  )
}
