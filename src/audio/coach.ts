import type { CueKind } from '@/domain/types'

// Soft synthesized tones (Web Audio) and an optional voice coach (Web Speech).
// Also the fallback for devices without vibration (iOS Safari).

type ToneSpec = Array<{ f: number; t: number; d: number }>

const TONES: Record<CueKind, ToneSpec> = {
  squeeze: [{ f: 523.25, t: 0, d: 0.5 }, { f: 659.25, t: 0.12, d: 0.6 }],
  hold: [{ f: 783.99, t: 0, d: 0.25 }],
  release: [{ f: 659.25, t: 0, d: 0.35 }, { f: 440, t: 0.16, d: 0.7 }],
  rest: [{ f: 392, t: 0, d: 0.8 }],
  cough: [{ f: 880, t: 0, d: 0.12 }, { f: 880, t: 0.16, d: 0.12 }, { f: 880, t: 0.32, d: 0.12 }],
  done: [{ f: 523.25, t: 0, d: 1.2 }, { f: 659.25, t: 0.15, d: 1.2 }, { f: 783.99, t: 0.3, d: 1.4 }],
}

class Coach {
  private ctx: AudioContext | null = null
  volume = 0.6

  /** Must be called from a user gesture (e.g. the Begin button) on iOS. */
  unlock() {
    if (typeof window === 'undefined') return
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    this.ctx ??= new Ctx()
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    // iOS needs speech to be primed from a gesture too.
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices()
  }

  tone(cue: CueKind) {
    const ctx = this.ctx
    if (!ctx || this.volume <= 0) return
    const now = ctx.currentTime
    for (const { f, t, d } of TONES[cue]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      const peak = 0.18 * this.volume
      gain.gain.setValueAtTime(0.0001, now + t)
      gain.gain.exponentialRampToValueAtTime(peak, now + t + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + d)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + d + 0.05)
    }
  }

  speak(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || this.volume <= 0) return
    const synth = window.speechSynthesis
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 0.92
    u.pitch = 0.95
    u.volume = Math.min(1, this.volume * 1.2)
    const voice = synth.getVoices().find((v) => /en/i.test(v.lang) && /female|samantha|serena|google uk english female|natural/i.test(v.name))
    if (voice) u.voice = voice
    synth.speak(u)
  }

  silence() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  get voiceSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window
  }
}

export const coach = new Coach()
