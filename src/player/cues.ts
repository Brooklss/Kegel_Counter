import { coach } from '@/audio/coach'
import type { Settings } from '@/data/store'
import type { Step } from '@/domain/types'
import { platform } from '@/platform'

/**
 * Feedback for entering a step: haptics, tones and voice.
 * Devices without vibration (iOS Safari) get audio cues instead, silently.
 */
export function playStepCues(step: Step, settings: Settings, say: string) {
  coach.volume = settings.volume
  let audioPlayed = false
  if (settings.haptics) {
    if (platform.haptics.supported) platform.haptics.play(step.cue)
    else {
      coach.tone(step.cue)
      audioPlayed = true
    }
  }
  if (settings.tones && !audioPlayed) coach.tone(step.cue)

  if (settings.voice && say) coach.speak(say)
}

/** Spoken countdown for the last seconds of a long hold, so you don't need to watch the screen. */
export function playCountdown(n: number, settings: Settings) {
  if (!settings.voice) return
  coach.volume = settings.volume
  coach.speak(String(n))
}

export function playDoneCues(settings: Settings) {
  coach.volume = settings.volume
  if (settings.haptics && platform.haptics.supported) platform.haptics.play('done')
  if (settings.tones || (settings.haptics && !platform.haptics.supported)) coach.tone('done')
  if (settings.voice) coach.speak('Done. Nice work.')
}
