import { useMotionValue, type MotionValue } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EXERCISE_BY_ID } from '@/domain/exercises'
import { TRAINING } from '@/config/training'
import { repShare } from '@/domain/stats'
import { isQualityExercise } from '@/domain/timeline'
import type { CompiledWorkout, SetLog, Step } from '@/domain/types'

export type PlayerStatus = 'idle' | 'running' | 'paused' | 'finished'

export interface PlayerResult {
  startedAt: string
  endedAt: string
  /** Reached the end with at least TRAINING.completeAtRepShare of the reps actually done. */
  completed: boolean
  /** Share of planned reps actually done (0…1). */
  repShare: number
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
  prevStep(): void
  restartBlock(): void
  skipBlock(): void
  end(): void
  /** Stop the session immediately without saving or firing onFinish. */
  discard(): void
  result: PlayerResult | null
}

export interface UsePlayerOptions {
  /** Keep advancing on wall-clock time when the tab is hidden or screen locks. */
  keepRunningInBackground?: boolean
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
export function usePlayer(
  workout: CompiledWorkout,
  onEnter: (step: Step, index: number) => void,
  onFinish: (r: PlayerResult) => void,
  options: UsePlayerOptions = {},
): Player {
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
    lastWall: 0,
    raf: 0,
    bgTimer: undefined as ReturnType<typeof setInterval> | undefined,
    startedAt: '',
    activeMs: 0,
    tensionMs: 0,
    left: -1,
    longestHold: 0,
    completedSteps: new Set<number>(),
    setTension: new Map<string, number>(),
  })
  const bgRef = useRef(Boolean(options.keepRunningInBackground))
  bgRef.current = Boolean(options.keepRunningInBackground)
  const onEnterRef = useRef(onEnter)
  const onFinishRef = useRef(onFinish)
  onEnterRef.current = onEnter
  onFinishRef.current = onFinish

  const repHasTension = useMemo(
    () => new Set(steps.filter((x) => x.repIndex >= 0 && x.tension).map((x) => `${x.blockIndex}:${x.setIndex}:${x.repIndex}`)),
    [steps],
  )

  const buildResult = useCallback(
    (completed: boolean): PlayerResult => {
      const st = r.current
      const reps = new Map<string, number>()
      let contractions = 0
      let longestHold = 0
      for (const idx of st.completedSteps) {
        const step = steps[idx]
        if (!step) continue
        if (step.kind === 'hold' && step.to > 0) longestHold = Math.max(longestHold, step.seconds)
        if (step.kind === 'contract' && step.from <= 0.05 && step.to > 0 && isQualityExercise(step.exerciseId)) contractions += 1
      }
      // A rep counts when the steps that do the work (squeeze/hold, or the whole rep
      // for relaxation drills) were actually done. Skipping the rest after it is fine.
      const work = new Map<string, { need: number; got: number }>()
      steps.forEach((step, idx) => {
        if (step.repIndex < 0) return
        const repKey = `${step.blockIndex}:${step.setIndex}:${step.repIndex}`
        const w = work.get(repKey) ?? { need: 0, got: 0 }
        if (step.tension || !repHasTension.has(repKey)) {
          w.need += 1
          if (st.completedSteps.has(idx)) w.got += 1
        }
        work.set(repKey, w)
      })
      for (const [repKey, w] of work) {
        if (w.need === 0 || w.got < w.need) continue
        const key = repKey.split(':').slice(0, 2).join(':')
        reps.set(key, (reps.get(key) ?? 0) + 1)
      }
      const sets: SetLog[] = []
      let flicks = 0
      for (const b of workout.blocks) {
        for (let s = 0; s < b.sets; s++) {
          const key = `${b.index}:${s}`
          const done = reps.get(key) ?? 0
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
      const share = repShare({ sets })
      return {
        startedAt: st.startedAt,
        endedAt: new Date().toISOString(),
        // Reaching the end by skipping doesn't make a session complete.
        completed: completed && share >= TRAINING.completeAtRepShare,
        repShare: share,
        durationSeconds: Math.round(st.activeMs / 1000),
        tensionSeconds: Math.round(st.tensionMs / 100) / 10,
        longestHoldSeconds: longestHold,
        flicks,
        contractions,
        sets,
      }
    },
    [workout, steps, repHasTension],
  )

  const stopTimers = () => {
    const st = r.current
    cancelAnimationFrame(st.raf)
    if (st.bgTimer !== undefined) {
      clearInterval(st.bgTimer)
      st.bgTimer = undefined
    }
  }

  const finish = useCallback(
    (completed: boolean) => {
      const st = r.current
      if (st.status === 'finished' || st.status === 'idle') return
      stopTimers()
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
    (i: number, notify = true) => {
      const st = r.current
      st.idx = i
      st.elapsed = 0
      st.left = Math.ceil(steps[i].seconds)
      setIndex(i)
      setSecondsLeft(st.left)
      intensity.set(steps[i].from)
      stepProgress.set(0)
      overall.set(Math.min(1, prefix[i] / totalMs))
      if (notify) onEnterRef.current(steps[i], i)
    },
    [steps, stepProgress, intensity, overall, prefix, totalMs],
  )

  const complete = useCallback(
    (natural: boolean, notify = true) => {
      const st = r.current
      if (natural && steps[st.idx]) st.completedSteps.add(st.idx)
      if (st.idx + 1 >= steps.length) finish(true)
      else enter(st.idx + 1, notify)
    },
    [steps, enter, finish],
  )

  const advance = useCallback(
    (dt: number, animateVisuals: boolean) => {
      const st = r.current
      let remaining = dt
      let stepsCrossed = 0
      while (remaining > 0 && st.status === 'running') {
        const step = steps[st.idx]
        if (!step) break
        const dur = step.seconds * 1000
        const toEnd = Math.max(0, dur - st.elapsed)
        const slice = Math.min(remaining, toEnd)
        st.elapsed += slice
        st.activeMs += slice
        if (step.tension) {
          st.tensionMs += slice
          const key = `${step.blockIndex}:${step.setIndex}`
          st.setTension.set(key, (st.setTension.get(key) ?? 0) + slice)
        }
        remaining -= slice
        const p = Math.min(1, st.elapsed / dur)
        if (p >= 1) {
          stepsCrossed += 1
          // Only play cues for the step we actually land on if jumping across multiple steps in background.
          const isLastJump = remaining <= 0 || stepsCrossed === 1
          complete(true, animateVisuals || isLastJump)
        } else {
          if (animateVisuals) {
            intensity.set(intensityAt(step, p))
            stepProgress.set(p)
            overall.set(Math.min(1, (prefix[st.idx] + st.elapsed) / totalMs))
            const left = Math.max(0, Math.ceil((dur - st.elapsed) / 1000))
            if (left !== st.left) {
              st.left = left
              setSecondsLeft(left)
            }
          }
          break
        }
      }
      if (!animateVisuals && st.status === 'running' && steps[st.idx]) {
        const step = steps[st.idx]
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
      }
    },
    [steps, prefix, totalMs, intensity, stepProgress, overall, complete],
  )

  const loop = useCallback(
    (ts: number) => {
      const st = r.current
      if (st.status !== 'running') return
      const dt = Math.min(250, Math.max(0, ts - (st.last || ts)))
      st.last = ts
      st.lastWall = performance.now()
      advance(dt, true)
      if (r.current.status === 'running') st.raf = requestAnimationFrame(loop)
    },
    [advance],
  )

  const run = useCallback(() => {
    const st = r.current
    st.status = 'running'
    st.last = 0
    st.lastWall = performance.now()
    setStatus('running')
    stopTimers()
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
    stopTimers()
    setStatus('paused')
  }, [])

  const resume = useCallback(() => {
    if (r.current.status === 'paused') run()
  }, [run])

  const skipStep = useCallback(() => {
    const st = r.current
    if (st.status === 'running' || st.status === 'paused') complete(false)
  }, [complete])

  const prevStep = useCallback(() => {
    const st = r.current
    if (st.status !== 'running' && st.status !== 'paused') return
    if (st.elapsed > 1500 || st.idx === 0) {
      enter(st.idx)
      return
    }
    const target = st.idx - 1
    st.completedSteps.delete(target)
    enter(target)
  }, [enter])

  const restartBlock = useCallback(() => {
    const st = r.current
    if (st.status !== 'running' && st.status !== 'paused') return
    const block = steps[st.idx]?.blockIndex
    if (block == null) return
    const first = steps.findIndex((s) => s.blockIndex === block)
    for (let i = first; i < steps.length; i++) {
      if (steps[i].blockIndex !== block) break
      st.completedSteps.delete(i)
    }
    for (const key of [...st.setTension.keys()]) {
      if (key.startsWith(`${block}:`)) st.setTension.delete(key)
    }
    enter(first)
  }, [steps, enter])

  const skipBlock = useCallback(() => {
    const st = r.current
    if (st.status !== 'running' && st.status !== 'paused') return
    const block = steps[st.idx].blockIndex
    const next = steps.findIndex((s, i) => i > st.idx && s.blockIndex !== block)
    if (next === -1) finish(false)
    else enter(next)
  }, [steps, enter, finish])

  const end = useCallback(() => finish(false), [finish])

  const discard = useCallback(() => {
    const st = r.current
    if (st.status === 'finished' || st.status === 'idle') return
    stopTimers()
    st.status = 'finished'
    setStatus('finished')
  }, [])

  // Pause automatically when hidden unless background running is enabled.
  useEffect(() => {
    const onVis = () => {
      const st = r.current
      if (document.visibilityState === 'hidden') {
        if (!bgRef.current) {
          pause()
        } else if (st.status === 'running' && st.bgTimer === undefined) {
          cancelAnimationFrame(st.raf)
          st.lastWall = performance.now()
          st.bgTimer = setInterval(() => {
            if (r.current.status !== 'running') return
            const now = performance.now()
            const dt = Math.max(0, now - r.current.lastWall)
            r.current.lastWall = now
            advance(dt, false)
          }, 250)
        }
      } else if (document.visibilityState === 'visible') {
        if (st.bgTimer !== undefined) {
          clearInterval(st.bgTimer)
          st.bgTimer = undefined
          if (st.status === 'running') {
            const now = performance.now()
            const dt = Math.max(0, now - st.lastWall)
            st.lastWall = now
            advance(dt, true)
            if (r.current.status === 'running') {
              st.last = 0
              st.raf = requestAnimationFrame(loop)
            }
          }
        }
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [pause, advance, loop])

  useEffect(() => () => stopTimers(), [])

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
    prevStep,
    restartBlock,
    skipBlock,
    end,
    discard,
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
