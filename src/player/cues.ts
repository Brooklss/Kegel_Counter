import { coach } from '@/audio/coach'
import type { Settings } from '@/data/store'
import type { Step } from '@/domain/types'
import { platform } from '@/platform'

const SPOKEN: Partial<Record<string, string>> = {
  'Get ready': 'Get ready',
  Squeeze: 'Squeeze',
  Hold: 'Hold',
  Release: 'And release',
  Rest: 'Rest',
  Flick: '',
  Pulse: '',
  Drop: 'Breathe in, and let it drop',
  Soften: 'Breathe out',
  Exhale: 'Exhale and lift',
  Inhale: 'Inhale, let go',
  Lock: 'Lock it',
  Build: '',
  'Drop & breathe': 'Breathe in and let everything drop',
  Lower: '',
  Breathe: 'Breathe',
  'Long hold': 'Hold it steady',
}

/**
 * Feedback for entering a step: haptics, tones and voice.
 * Devices without vibration (iOS Safari) get audio cues instead, silently.
 */
export function playStepCues(step: Step, settings: Settings, isFirstOfBlock: boolean, blockName: string) {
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

  if (settings.voice) {
    if (isFirstOfBlock) coach.speak(blockName)
    else {
      const phrase = SPOKEN[step.label] ?? (step.label.startsWith('Floor') ? step.label : '')
      if (phrase) coach.speak(phrase)
    }
  }
}

export function playDoneCues(settings: Settings) {
  coach.volume = settings.volume
  if (settings.haptics && platform.haptics.supported) platform.haptics.play('done')
  if (settings.tones || (settings.haptics && !platform.haptics.supported)) coach.tone('done')
  if (settings.voice) coach.speak('Session complete. Nicely done.')
}
