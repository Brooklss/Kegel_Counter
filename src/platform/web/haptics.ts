import type { CueKind } from '@/domain/types'
import type { HapticsAdapter } from '../types'

/** Vibration patterns (ms). Long buzz = squeeze, double tap = release. */
export const VIBRATION_PATTERNS: Record<CueKind, number[]> = {
  squeeze: [260],
  hold: [25],
  release: [45, 70, 45],
  rest: [15],
  cough: [70, 50, 70, 50, 70],
  done: [120, 90, 120, 90, 320],
}

/**
 * Web Vibration API. Works on Android Chrome/Firefox; iOS Safari has no
 * navigator.vibrate, so `supported` is false there and the player uses audio.
 */
export function createWebHaptics(): HapticsAdapter {
  const supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && /Android|Mobile/i.test(navigator.userAgent)
  return {
    supported,
    play(cue) {
      if (!supported) return
      try {
        navigator.vibrate(VIBRATION_PATTERNS[cue])
      } catch {
        /* some browsers throw without a user gesture; ignore */
      }
    },
    stop() {
      if (supported) navigator.vibrate(0)
    },
  }
}
