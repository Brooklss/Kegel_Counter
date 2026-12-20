import { dayKey } from './stats'

// Guided Start-Stop stamina practice, warm-up aid, and slow-burn sensual reading
// (plus custom user-saved stories). Pure data & logic, local-first & syncable.

export type ResponseLevel = 'soft' | 'partial' | 'firm'
export type PaceQuality = 'light' | 'medium' | 'rushed'

export interface PracticeSession {
  id: string
  at: string
  /** Seconds actively practicing (excluding pause cooldowns). */
  activeSeconds: number
  /** Total session duration including warm-up and pause resets. */
  totalSeconds: number
  /** Number of 7/10 pauses (plateaus) completed. */
  plateaus: number
  response: ResponseLevel
  pace: PaceQuality
  /** Practiced without visual porn or porn memories. */
  pornFree: boolean
  note?: string
  updatedAt: string
}

export interface SavedStory {
  id: string
  title: string
  body: string
  mood?: string
  favorite?: boolean
  createdAt: string
  updatedAt: string
}

export interface PracticeState {
  warmupSeconds: number
  pauseSeconds: number
  sessions: PracticeSession[]
  deletedSessionIds: string[]
  stories: SavedStory[]
  deletedStoryIds: string[]
}

export function defaultPractice(): PracticeState {
  return {
    warmupSeconds: 60,
    pauseSeconds: 35,
    sessions: [],
    deletedSessionIds: [],
    stories: [],
    deletedStoryIds: [],
  }
}

// ── Arousal scale & getting-started help ───────────────────────────────────

export interface ArousalZone {
  range: string
  name: string
  hint: string
}

export const AROUSAL_ZONES: ArousalZone[] = [
  {
    range: '1–3',
    name: 'Warm-up',
    hint: 'Calm, slow touch and warmth. No pressure to get fully hard right away—blood flow follows relaxation.',
  },
  {
    range: '4–6',
    name: 'Steady zone',
    hint: 'Comfortable, present sensation. Breathe into your belly, keep glutes soft, and use a light grip.',
  },
  {
    range: '7',
    name: 'Checkpoint — Pause here',
    hint: 'Notice the earliest buildup before the reflex kicks in. Tap Pause, take hands off, and drop your pelvic floor.',
  },
  {
    range: '8–10',
    name: 'Point of no return',
    hint: 'Too close to stop easily. Next time, pause slightly earlier at 6 or 7 so you stay in control.',
  },
]

export interface SlowStartTip {
  title: string
  body: string
}

export const SLOW_START_TIPS: SlowStartTip[] = [
  {
    title: 'You do not need a full erection to start',
    body: 'Blood flow follows calm parasympathetic nerves—not force. Starting gently at soft or half-firm builds healthy nerve pathways without rushing.',
  },
  {
    title: 'Flatline after quitting porn is normal',
    body: 'In weeks 2–6 without porn, brain receptors are resetting and desire can feel quiet. Do not panic-test yourself with porn; keep things warm, slow, or switch to a 3-minute pelvic release.',
  },
  {
    title: 'Stop checking "is it working yet?"',
    body: 'Watching yourself triggers adrenaline, which literally tightens blood vessels. Put attention on warmth, breathing, or reading a slow story instead of judging firmness.',
  },
  {
    title: 'Use warmth, lubrication & a light touch',
    body: 'A dry, tight "death grip" desensitizes nerves. Warm hands, water-based lube or lotion, and slow feather-light motion help wake up natural sensitivity.',
  },
]

// ── Slow-burn sensual reading & imagination prompts ────────────────────────

export interface SensualScene {
  id: string
  title: string
  mood: 'Slow & warm' | 'Playful' | 'Morning' | 'Quiet closeness'
  readMinutes: number
  paragraphs: string[]
}

export const SENSUAL_SCENES: SensualScene[] = [
  {
    id: 'rain-window',
    title: 'Rain against the bedroom glass',
    mood: 'Slow & warm',
    readMinutes: 2,
    paragraphs: [
      'Rain taps a steady rhythm against the dark window while the room stays warm under a heavy duvet. Neither of you has anywhere to be for the next hour. Her back is pressed softly against your chest, breathing unhurried and deep.',
      'Your hand rests at the curve of her waist—not grabbing, not rushing—just feeling the warmth of skin rise and fall with every breath. When she shifts closer and tilts her head back to meet your mouth, the kiss is slow enough that you taste the warmth of it.',
      'Her fingers lace into yours and guide your palm slowly higher along her ribs. You notice how light the pressure can be when there is no clock ticking—just fingertips tracing collarbones, neck, and the soft heat of her breath against your ear.',
    ],
  },
  {
    id: 'sunday-morning',
    title: 'Late Sunday sunlight',
    mood: 'Morning',
    readMinutes: 2,
    paragraphs: [
      'Pale sunlight cuts across the sheets, warming your legs before either of you fully wakes. She turns toward you half-asleep, hair falling over one shoulder, and lets out a quiet sigh as your arm drapes over her hip.',
      'There is no rush to prove anything. Her palm moves lazily down your chest and rests low on your stomach, fingers warm and unhurried. Every slow brush makes your breath lengthen into your belly instead of speeding up.',
      'When she leans in to kiss your collarbone and whispers how good this feels first thing in the morning, you let your shoulders sink into the mattress and stay right with the warmth of her skin.',
    ],
  },
  {
    id: 'couch-close',
    title: 'After everyone leaves',
    mood: 'Playful',
    readMinutes: 2,
    paragraphs: [
      'The front door clicks shut, leaving the apartment quiet and softly lit by a single lamp in the corner. She walks back toward the couch with a half-smile, kicking off her shoes and sitting sideways across your lap.',
      'Her hands cup your face while she kisses you—light at first, then lingering until you feel your pulse slow and deepen. Her fingers slide into the hair at the back of your neck as the weight of her thighs settles softly against yours.',
      'When she pulls back an inch, her forehead rests against yours, both of you smiling and breathing softly. She traces a slow line down your chest under your shirt, taking all the time in the world.',
    ],
  },
  {
    id: 'shower-steam',
    title: 'Steam and warm hands',
    mood: 'Slow & warm',
    readMinutes: 2,
    paragraphs: [
      'Warm water runs steadily over your shoulders as steam fills the glass. She steps in behind you, pressing her cheek gently against your shoulder blade while her palms smooth warm soap slowly across your chest and hips.',
      'You lean back into her touch and exhale slowly. When you turn around to face her, water beads across her collarbones and lips. You take her wrists gently, then run your palms down the slick curve of her back.',
      'Nothing feels frantic. The heat of the water keeps every muscle loose and relaxed while she tilts her face up, eyes dark and focused completely on you.',
    ],
  },
  {
    id: 'hotel-night',
    title: 'Quiet floor above the city',
    mood: 'Quiet closeness',
    readMinutes: 2,
    paragraphs: [
      'City lights hum faintly twenty floors below the curtains. She sits on the edge of the crisp white bed, pulling you gently by the belt loop until you are standing right between her knees.',
      'Her palms slide slowly up your sides under your shirt, fingers tracing every rib. She looks up at you with quiet certainty—no rush, no distraction, phones left untouched across the room.',
      'When you lean down to kiss her neck, her breath catches softly against your shoulder and her hands tighten slightly around your waist, inviting you to slow down even more.',
    ],
  },
  {
    id: 'kitchen-counter',
    title: 'Midnight tea and eye contact',
    mood: 'Playful',
    readMinutes: 2,
    paragraphs: [
      'The kitchen is dim except for the warm glow above the stove. She leans back against the counter in an oversized T-shirt, watching you walk over with a quiet smile that says she already knows what she wants.',
      'You step into her space and rest one hand lightly on the small of her back. The cotton is soft and warm against your palm. She rests both hands on your chest, feeling your heart steady out.',
      'Her lips brush yours once, twice, teasingly slow, until she laughs softly against your mouth and pulls you closer by the collar.',
    ],
  },
  {
    id: 'massage-oil',
    title: 'Warm oil, slow hands',
    mood: 'Slow & warm',
    readMinutes: 2,
    paragraphs: [
      'A single candle flickers on the nightstand. You warm a few drops of lotion between your palms before resting them smoothly across her shoulders, working slowly down along her spine.',
      'She lets out a long exhale into the pillow as the tension melts out of her back. Your thumbs trace the curve of her lower back and hips with light, steady pressure.',
      'When she rolls onto her side to face you, her eyes are half-closed and calm. She reaches out and lets her fingertips drift slowly down your forearm and ribs, returning the exact same patience.',
    ],
  },
  {
    id: 'backseat-rain',
    title: 'Parked overlooking the coast',
    mood: 'Quiet closeness',
    readMinutes: 2,
    paragraphs: [
      'Mist blurs the windshield while the radio hums low. She unbuckles and slides closer across the center, pulling your jacket open so she can tuck her cold hands inside against your warm shirt.',
      'You wrap an arm around her shoulders and feel her shiver settle into warmth. She tips her chin up, kissing the corner of your jaw before finding your mouth slowly.',
      'The world outside feels miles away—only breath, shared heat, and the unhurried rhythm of her fingers tracing your collarbone.',
    ],
  },
  {
    id: 'dance-living-room',
    title: 'Slow song in the dark',
    mood: 'Quiet closeness',
    readMinutes: 2,
    paragraphs: [
      'A slow record plays softly in the living room. You hold her close enough that your hips move together easily, one hand resting flat against the center of her back.',
      'Her cheek stays tucked against your neck. Every few seconds her lips brush softly below your ear, sending a calm wave of heat down your spine without making you rush.',
      'You keep breathing low and steady, letting her set the pace as she slides her palms slowly down your chest.',
    ],
  },
  {
    id: 'beach-dusk',
    title: 'Salt air after sunset',
    mood: 'Morning',
    readMinutes: 2,
    paragraphs: [
      'Evening air cools the porch while your skin still holds the warmth of the afternoon sun. She sits between your knees on the wide lounge chair, leaning back against your chest under one shared blanket.',
      'Your hands rest comfortably over hers as the ocean rolls softly in the distance. Every time she shifts back against you and sighs, you feel how effortless closeness is when nothing is forced.',
      'She turns her face to catch your lips in a long, unhurried kiss that tastes faintly of salt and summer night.',
    ],
  },
  {
    id: 'waking-touch',
    title: 'Five more minutes before the alarm',
    mood: 'Morning',
    readMinutes: 2,
    paragraphs: [
      'Gray dawn light fills the curtains twenty minutes before the alarm. You wake up already turned toward her, the warmth of her back curled neatly against your chest.',
      'Your hand glides softly from her hip down along the warm curve of her thigh, slow enough to feel every inch of skin. She murmurs softly and presses back into your palm.',
      'Without saying a word, she turns in your arms and rests her warm forehead against yours, breathing together in the quiet room.',
    ],
  },
  {
    id: 'eye-contact-breath',
    title: 'Unhurried presence',
    mood: 'Slow & warm',
    readMinutes: 2,
    paragraphs: [
      'She sits facing you cross-legged on the bed, knees touching yours, both of you taking three slow breaths together. Her hands rest lightly over your chest so she can feel every inhale.',
      'When she leans forward to kiss you, there is zero haste—just soft lips parting, a pause to breathe, and warm palms resting along your sides.',
      'You notice that when you stay in your body instead of racing ahead in your head, every small touch feels ten times richer and completely natural.',
    ],
  },
]

const PROMPT_SETTINGS = [
  'a quiet rainstorm tapping against a bedroom window',
  'warm early-morning sunlight across soft sheets',
  'a dim living room lit only by a corner lamp after midnight',
  'a warm steam-filled shower at the end of a long day',
  'a quiet hotel room high above city lights',
  'a warm blanket on a porch listening to waves at dusk',
]

const PROMPT_MOMENTS = [
  'her leaning in slowly to kiss your neck while you breathe calmly into your belly',
  'unhurried eye contact and light fingertips tracing along your ribs and waist',
  'skin-to-skin warmth with zero clock and zero pressure to rush',
  'whispering close to your ear as her palm moves slowly across your chest and hips',
  'slow kissing that pauses just to catch your breath together and feel the heat build naturally',
]

const PROMPT_FOCUS = [
  'Keep your jaw, shoulders, and pelvic floor loose; notice warmth rather than speed.',
  'Use a feather-light touch and imagine real skin warmth instead of screens or camera angles.',
  'Match your breath to a slow 4-second inhale and 6-second exhale while letting sensitivity build gradually.',
  'Notice texture, weight, and steady closeness—if you jump ahead, bring attention back to slow breathing.',
]

export function generateImaginationPrompt(seed = Date.now()): string {
  const s = Math.abs(Math.floor(seed))
  const setting = PROMPT_SETTINGS[s % PROMPT_SETTINGS.length]
  const moment = PROMPT_MOMENTS[Math.floor(s / 3) % PROMPT_MOMENTS.length]
  const focus = PROMPT_FOCUS[Math.floor(s / 7) % PROMPT_FOCUS.length]
  return `Picture ${setting} — ${moment}. ${focus}`
}

// ── Stats & XP ─────────────────────────────────────────────────────────────

export interface PracticeStats {
  count: number
  avgActiveSeconds: number
  bestActiveSeconds: number
  avgPlateaus: number
  firmRate: number | null
  lightPaceRate: number | null
}

export function practiceStats(sessions: PracticeSession[], now: Date = new Date(), windowDays = 30): PracticeStats {
  const cutoff = new Date(now.getTime() - windowDays * 86_400_000).toISOString()
  const list = sessions.filter((s) => s.at >= cutoff)
  if (list.length === 0) {
    return { count: 0, avgActiveSeconds: 0, bestActiveSeconds: 0, avgPlateaus: 0, firmRate: null, lightPaceRate: null }
  }
  const avgActiveSeconds = Math.round(list.reduce((a, s) => a + s.activeSeconds, 0) / list.length)
  const bestActiveSeconds = list.reduce((m, s) => Math.max(m, s.activeSeconds), 0)
  const avgPlateaus = Math.round((list.reduce((a, s) => a + s.plateaus, 0) / list.length) * 10) / 10
  const firmRate = list.filter((s) => s.response === 'firm').length / list.length
  const lightPaceRate = list.filter((s) => s.pace === 'light').length / list.length
  return { count: list.length, avgActiveSeconds, bestActiveSeconds, avgPlateaus, firmRate, lightPaceRate }
}

/** Up to 1 mindful porn-free control practice per day earns 20 XP toward the shared Floor rank. */
export function practiceXp(p: PracticeState): number {
  const days = new Set<string>()
  for (const s of p.sessions) {
    if (s.pornFree && s.activeSeconds >= 120) days.add(dayKey(s.at))
  }
  return days.size * 20
}

// ── Sync merge ─────────────────────────────────────────────────────────────

const TOMBSTONE_CAP = 300

function mergeList<T extends { id: string; updatedAt: string }>(
  local: T[],
  remote: T[],
  deletedIds: Set<string>,
  sortKey: (x: T) => string,
): T[] {
  const map = new Map<string, T>()
  for (const item of [...local, ...remote]) {
    if (deletedIds.has(item.id)) continue
    const have = map.get(item.id)
    if (!have || item.updatedAt > have.updatedAt) map.set(item.id, item)
  }
  return [...map.values()].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
}

export function mergePractice(local: PracticeState, remote: Partial<PracticeState> | undefined | null): PracticeState {
  if (!remote || typeof remote !== 'object') return local
  const delSessions = new Set([...local.deletedSessionIds, ...(remote.deletedSessionIds ?? [])])
  const delStories = new Set([...local.deletedStoryIds, ...(remote.deletedStoryIds ?? [])])
  return {
    warmupSeconds: remote.warmupSeconds ?? local.warmupSeconds,
    pauseSeconds: remote.pauseSeconds ?? local.pauseSeconds,
    sessions: mergeList(local.sessions, remote.sessions ?? [], delSessions, (x) => x.at),
    deletedSessionIds: [...delSessions].slice(-TOMBSTONE_CAP),
    stories: mergeList(local.stories, remote.stories ?? [], delStories, (x) => x.createdAt),
    deletedStoryIds: [...delStories].slice(-TOMBSTONE_CAP),
  }
}
