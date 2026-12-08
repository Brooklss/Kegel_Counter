import { useMotionValue, type MotionValue } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import type { CompiledWorkout, SetLog, Step } from '@/domain/types'

export type PlayerStatus = 'idle' | 'running' | 'paused' | 'finished'

export interface PlayerResult {
  startedAt: string
  endedAt: string
  completed: boolean
  durationSeconds: number
  tensionSeconds: number
  longestHoldSeconds: number
  flicks: number
  contractions: number
  sets: SetLog[]
}

export interface Player {
  status: PlayerStatus
  index: number
  step: Step | undefined
  nextStep: Step | undefined
  secondsLeft: number
  /** Current target intensity (-1…1), updated every frame. */
  intensity: MotionValue<number>
  /** Progress through the current step (0…1). */
  stepProgress: MotionValue<number>
  /** Progress through the whole session (0…1). */
  overall: MotionValue<number>
  start(): void
  pause(): void
  resume(): void
  skipStep(): void
  skipBlock(): void
  end(): void
  result: PlayerResult | null
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3

function intensityAt(step: Step, p: number): number {
  switch (step.kind) {
    case 'hold':
      return step.to
    case 'contract':
      return step.from + (step.to - step.from) * easeOut(Math.min(1, p * 1.15))
    case 'rest':
      return step.from + (step.to - step.from) * easeOut(Math.min(1, p * 3))
    default:
      return step.from + (step.to - step.from) * easeInOut(p)
  }
}

/**
 * Drives a compiled workout in real time with requestAnimationFrame.
 * Visual state goes through MotionValues (no React re-render per frame);
 * React state only changes when the step or the whole-second countdown changes.
 */
export function usePlayer(workout: CompiledWorkout, onEnter: (step: Step, index: number) => void, onFinish: (r: PlayerResult) => void): Player {
  const steps = workout.steps
  const [status, setStatus] = useState<PlayerStatus>('idle')
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(steps[0]?.seconds ?? 0))
  const [result, setResult] = useState<PlayerResult | null>(null)

  const intensity = useMotionValue(0)
  const stepProgress = useMotionValue(0)
  const overall = useMotionValue(0)

  const prefix = useMemo(() => {
    const out: number[] = []
    let acc = 0
    for (const s of steps) {
      out.push(acc)
      acc += s.seconds * 1000
    }
    return out
  }, [steps])
  const totalMs = Math.max(1, workout.totalSeconds * 1000)

  const r = useRef({
    status: 'idle' as PlayerStatus,
    idx: 0,
    elapsed: 0,
    last: 0,
    raf: 0,
    left: -1,
    startedAt: '',
    activeMs: 0,
    tensionMs: 0,
    longestHold: 0,
    contractions: 0,
    reps: new Map<string, number>(),
    setTension: new Map<string, number>(),
  })
  const onEnterRef = useRef(onEnter)
  const onFinishRef = useRef(onFinish)
  onEnterRef.current = onEnter
  onFinishRef.current = onFinish

  const buildResult = useCallback(
    (completed: boolean): PlayerResult => {
      const st = r.current
      const sets: SetLog[] = []
      let flicks = 0
      for (const b of workout.blocks) {
        for (let s = 0; s < b.sets; s++) {
          const key = `${b.index}:${s}`
          const done = st.reps.get(key) ?? 0
          if (EXERCISE_BY_ID[b.exerciseId].counts === 'flick') flicks += done
          sets.push({
            blockIndex: b.index,
            exerciseId: b.exerciseId,
            setIndex: s,
            targetReps: b.repsPerSet,
            completedReps: done,
            targetHoldSeconds: b.holdSeconds,
            tensionSeconds: Math.round((st.setTension.get(key) ?? 0) / 100) / 10,
          })
        }
      }
      return {
        startedAt: st.startedAt,
        endedAt: new Date().toISOString(),
        completed,
        durationSeconds: Math.round(st.activeMs / 1000),
        tensionSeconds: Math.round(st.tensionMs / 100) / 10,
        longestHoldSeconds: st.longestHold,
        flicks,
        contractions: st.contractions,
        sets,
      }
    },
    [workout],
  )

  const finish = useCallback(
    (completed: boolean) => {
      const st = r.current
      if (st.status === 'finished' || st.status === 'idle') return
      cancelAnimationFrame(st.raf)
      st.status = 'finished'
      setStatus('finished')
      overall.set(completed ? 1 : overall.get())
      const res = buildResult(completed)
      setResult(res)
      onFinishRef.current(res)
    },
    [buildResult, overall],
  )

  const enter = useCallback(
    (i: number) => {
      const st = r.current
      st.idx = i
      st.elapsed = 0
      st.left = Math.ceil(steps[i].seconds)
      setIndex(i)
      setSecondsLeft(st.left)
      stepProgress.set(0)
      onEnterRef.current(steps[i], i)
    },
    [steps, stepProgress],
  )

  const complete = useCallback(
    (natural: boolean) => {
      const st = r.current
      const step = steps[st.idx]
      if (natural && step) {
        if (step.kind === 'hold' && step.to > 0) st.longestHold = Math.max(st.longestHold, step.seconds)
        if (step.kind === 'contract' && step.from <= 0.05 && step.to > 0) st.contractions += 1
        if (step.repEnd) {
          const key = `${step.blockIndex}:${step.setIndex}`
          st.reps.set(key, (st.reps.get(key) ?? 0) + 1)
        }
      }
      if (st.idx + 1 >= steps.length) finish(true)
      else enter(st.idx + 1)
    },
    [steps, enter, finish],
  )

  const loop = useCallback(
    (ts: number) => {
      const st = r.current
      if (st.status !== 'running') return
      const dt = Math.min(250, Math.max(0, ts - (st.last || ts)))
      st.last = ts
      const step = steps[st.idx]
      st.elapsed += dt
      st.activeMs += dt
      if (step.tension) {
        st.tensionMs += dt
        const key = `${step.blockIndex}:${step.setIndex}`
        st.setTension.set(key, (st.setTension.get(key) ?? 0) + dt)
      }
      const dur = step.seconds * 1000
      const p = Math.min(1, st.elapsed / dur)
      intensity.set(intensityAt(step, p))
      stepProgress.set(p)
      overall.set(Math.min(1, (prefix[st.idx] + st.elapsed) / totalMs))
      const left = Math.max(0, Math.ceil((dur - st.elapsed) / 1000))
      if (left !== st.left) {
        st.left = left
        setSecondsLeft(left)
      }
      if (p >= 1) complete(true)
      if (r.current.status === 'running') st.raf = requestAnimationFrame(loop)
    },
    [steps, prefix, totalMs, intensity, stepProgress, overall, complete],
  )

  const run = useCallback(() => {
    const st = r.current
    st.status = 'running'
    st.last = 0
    setStatus('running')
    cancelAnimationFrame(st.raf)
    st.raf = requestAnimationFrame(loop)
  }, [loop])

  const start = useCallback(() => {
    if (r.current.status !== 'idle' || steps.length === 0) return
    r.current.startedAt = new Date().toISOString()
    enter(0)
    run()
  }, [steps.length, enter, run])

  const pause = useCallback(() => {
    const st = r.current
    if (st.status !== 'running') return
    st.status = 'paused'
    cancelAnimationFrame(st.raf)
    setStatus('paused')
  }, [])

  const resume = useCallback(() => {
    if (r.current.status === 'paused') run()
  }, [run])

  const skipStep = useCallback(() => {
    const st = r.current
    if (st.status === 'running' || st.status === 'paused') complete(false)
  }, [complete])

  const skipBlock = useCallback(() => {
    const st = r.current
    if (st.status !== 'running' && st.status !== 'paused') return
    const block = steps[st.idx].blockIndex
    const next = steps.findIndex((s, i) => i > st.idx && s.blockIndex !== block)
    if (next === -1) finish(false)
    else enter(next)
  }, [steps, enter, finish])

  const end = useCallback(() => finish(false), [finish])

  // Pause automatically when the app is hidden (rAF stops anyway; this keeps timing honest).
  useEffect(() => {
    const onVis = () => document.visibilityState === 'hidden' && pause()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pause])

  useEffect(() => () => cancelAnimationFrame(r.current.raf), [])

  return {
    status,
    index,
    step: steps[index],
    nextStep: steps[index + 1],
    secondsLeft,
    intensity,
    stepProgress,
    overall,
    start,
    pause,
    resume,
    skipStep,
    skipBlock,
    end,
    result,
  }
}

/** Keep the screen awake while a session runs (where supported). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release()
      } catch {
        /* denied or unsupported */
      }
    }
    void acquire()
    const onVis = () => document.visibilityState === 'visible' && void acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [active])
}
