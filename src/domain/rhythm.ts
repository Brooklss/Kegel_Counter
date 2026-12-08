// Rhythm mode: follow a moving target line by holding the screen while you squeeze.

export interface Window {
  /** Seconds from start. */
  start: number
  end: number
}

/** Seeded PRNG so a pattern can be replayed. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface PatternOptions {
  /** Maximum long-hold duration in seconds (default 6). */
  maxHold?: number
}

/** A mix of quick flicks, medium and long holds, with rests at least as long as each squeeze. */
export function makePattern(durationSeconds = 60, seed = Date.now(), opts: PatternOptions = {}): Window[] {
  const rand = mulberry32(seed)
  const maxHold = Math.max(4, Math.min(10, Math.round(opts.maxHold ?? 6)))
  const extra = Math.max(0, maxHold - 4)
  const out: Window[] = []
  let t = 3 // lead-in
  while (t < durationSeconds - 2) {
    const r = rand()
    const len = r < 0.4 ? 1 : r < 0.75 ? 2 + Math.round(rand()) : 4 + Math.round(rand() * extra)
    const end = Math.min(t + len, durationSeconds - 1)
    out.push({ start: t, end })
    t = end + Math.max(1.5, len * (1 + rand() * 0.5))
  }
  return out
}

export const targetOn = (pattern: Window[], t: number) => pattern.some((w) => t >= w.start && t < w.end)

/** Within `grace` seconds of an edge, either state counts as correct (reaction time). */
export function nearEdge(pattern: Window[], t: number, grace = 0.25): boolean {
  return pattern.some((w) => Math.abs(t - w.start) < grace || Math.abs(t - w.end) < grace)
}

/** Accumulates per-frame accuracy. */
export class RhythmScorer {
  matched = 0
  total = 0
  pressedTime = 0
  constructor(private pattern: Window[]) {}
  sample(t: number, dt: number, pressed: boolean) {
    this.total += dt
    if (pressed) this.pressedTime += dt
    if (pressed === targetOn(this.pattern, t) || nearEdge(this.pattern, t)) this.matched += dt
  }
  get accuracy() {
    return this.total ? Math.round((this.matched / this.total) * 100) : 0
  }
}
