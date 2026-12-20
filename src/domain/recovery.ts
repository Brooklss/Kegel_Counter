import { addDays, dayKey, startOfDay } from './stats'

// Quit-porn recovery: a clean-time streak, urges and slips, daily check-ins,
// a personal plan, and the insights drawn from them. Pure data and functions,
// no React or browser APIs, so it is easy to test and to merge across devices.

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** "porn" = no porn. "porn-mo" = no porn and no masturbation. */
export type QuitGoal = 'porn' | 'porn-mo'

interface EventBase {
  id: string
  /** When it happened. */
  at: string
  updatedAt: string
}

/** An urge you rode out. */
export interface UrgeEvent extends EventBase {
  kind: 'urge'
  /** 1 (mild) … 5 (very strong). */
  intensity: number
  triggers: string[]
  place?: string
  /** Logged from the SOS screen. */
  sos?: boolean
  note?: string
}

/** A slip: the streak restarts from here. */
export interface SlipEvent extends EventBase {
  kind: 'slip'
  intensity?: number
  triggers: string[]
  place?: string
  note?: string
  /** "Next time I will …" */
  lesson?: string
}

/** One a day: mood, urge level and the day's promise. */
export interface CheckInEvent extends EventBase {
  kind: 'checkin'
  /** Local day, YYYY-MM-DD. */
  day: string
  /** 1 (bad) … 5 (great). */
  mood: number
  /** 0 none, 1 mild, 2 strong. */
  urge: number
  pledged: boolean
}

export type RecoveryEvent = UrgeEvent | SlipEvent | CheckInEvent

export interface IfThenPlan {
  id: string
  when: string
  then: string
}

export interface RecoveryState {
  enabled: boolean
  goal: QuitGoal
  /** Clean time counts from here (or from the last slip, whichever is later). */
  startedAt: string
  /** How many days the user is aiming for first. */
  targetDays: number
  reasons: string[]
  plans: IfThenPlan[]
  /** Ids of finished checklist items (see CHECKLIST). */
  checklist: string[]
  /** A note to read in a weak moment. */
  letter: string
  partnerName: string
  partnerPhone: string
  /** Last edit of anything above (last write wins between devices). */
  profileUpdatedAt: string
  events: RecoveryEvent[]
  /** Tombstones, so a deleted entry isn't brought back by another device. */
  deletedIds: string[]
}

export function defaultRecovery(now = new Date().toISOString()): RecoveryState {
  return {
    enabled: false,
    goal: 'porn',
    startedAt: now,
    targetDays: 90,
    reasons: [],
    plans: [],
    checklist: [],
    letter: '',
    partnerName: '',
    partnerPhone: '',
    profileUpdatedAt: '1970-01-01T00:00:00.000Z',
    events: [],
    deletedIds: [],
  }
}

// ── Content ────────────────────────────────────────────────────────────────

export const TRIGGERS = [
  'Bored',
  'Stressed',
  'Lonely',
  'Tired',
  'Late at night',
  'Alone at home',
  'In bed with phone',
  'Social media',
  'Saw something',
  'Sad or down',
  'Anxious',
  'Angry',
  'After drinking',
  'Rejected',
  'Horny',
  'Procrastinating',
] as const

export const PLACES = ['Bed', 'Bathroom', 'Desk', 'Couch', 'Out', 'Other'] as const

export const REASON_IDEAS = [
  'Better sex with a real partner',
  'Stronger, more reliable erections',
  'More energy and focus',
  'Feel proud of myself',
  'Stop wasting hours',
  'Be present in my relationship',
  'More confidence around people',
  'Sleep better',
  'Be the man I want to be',
  'Stop feeling ashamed',
]

export const PLAN_IDEAS: Array<Omit<IfThenPlan, 'id'>> = [
  { when: "I'm in bed with my phone", then: 'I put the phone on the other side of the room' },
  { when: "I'm bored and alone", then: 'I go for a 10-minute walk' },
  { when: 'I feel stressed', then: 'I do 20 push-ups or a Floor session' },
  { when: 'I see something triggering', then: 'I look away, close the app and open SOS' },
  { when: "It's after 11 pm", then: 'my phone goes on charge outside the bedroom' },
  { when: 'I feel lonely', then: 'I message or call a friend' },
]

export interface ChecklistItem {
  id: string
  title: string
  how: string
}

export const CHECKLIST: ChecklistItem[] = [
  {
    id: 'blocker-phone',
    title: 'Block adult sites on your phone',
    how: 'iPhone: Settings → Screen Time → Content & Privacy Restrictions → App Store, Media, Web & Games → Web Content → Limit Adult Websites. Let someone else set the passcode. Android: Settings → Network → Private DNS → enter family.cloudflare-dns.com.',
  },
  {
    id: 'blocker-computer',
    title: 'Block them on your computer too',
    how: "Set your router or computer DNS to Cloudflare for Families (1.1.1.3 and 1.0.0.3), or install a blocker browser extension. Turn on SafeSearch in every browser you use.",
  },
  {
    id: 'clear',
    title: 'Delete saved stuff',
    how: 'Clear bookmarks, saved files, private tabs, and browser history. Log out of accounts and uninstall apps you used for it.',
  },
  {
    id: 'feeds',
    title: 'Clean up your feeds',
    how: 'Unfollow or mute accounts that tempt you on Instagram, TikTok, X and Reddit. Turn off the "explore" and "for you" pages where you can.',
  },
  {
    id: 'bedroom',
    title: 'Phone sleeps outside the bedroom',
    how: 'Charge it in another room, and use a cheap alarm clock. Most slips happen in bed, late at night.',
  },
  {
    id: 'evenings',
    title: 'Plan your evenings',
    how: 'Have something to do in the hours when you usually slip: gym, a call, a game with friends, a book, an early night.',
  },
  {
    id: 'tell',
    title: 'Tell one person you trust',
    how: 'A friend, partner, brother or counsellor. Ask them to check in once a week. Secrets keep habits strong.',
  },
  {
    id: 'body',
    title: 'Move every day',
    how: 'A walk, a workout or your Floor sessions. Exercise lowers stress and urges, and builds the self-control muscle.',
  },
]

export const SOS_ACTIONS = [
  { id: 'leave', label: 'Get up and leave the room' },
  { id: 'water', label: 'Splash cold water on your face' },
  { id: 'pushups', label: 'Do 20 push-ups or squats' },
  { id: 'walk', label: 'Go outside for a short walk' },
  { id: 'phone', label: 'Put the phone down, across the room' },
  { id: 'shower', label: 'Take a cold shower' },
  { id: 'music', label: 'Put on loud music and move' },
  { id: 'write', label: 'Write down how you feel' },
]

// ── Milestones ─────────────────────────────────────────────────────────────

export const MILESTONES = [1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365] as const

export const MILESTONE_NOTE: Record<number, string> = {
  1: 'The first day is the hardest decision. You made it.',
  3: 'Three days. The first urges are often the loudest. You rode them out.',
  7: 'One full week. A real habit change has started.',
  14: 'Two weeks. Many men say urges come less often from here.',
  21: 'Three weeks. New routines are starting to stick.',
  30: 'A whole month. This is a big deal. Be proud.',
  45: 'Six weeks. Keep your guard up on good days too.',
  60: 'Two months. You are proving who you are.',
  90: 'Ninety days. The classic goal. Most men feel a clear difference by now.',
  120: 'Four months. This is just how you live now.',
  180: 'Half a year. Incredible discipline.',
  270: 'Nine months. Keep going.',
  365: 'One full year. Legendary.',
}

export function nextQuitMilestone(days: number): { target: number; prev: number } {
  const target = MILESTONES.find((m) => m > days) ?? Math.ceil((days + 1) / 100) * 100
  const prev = [...MILESTONES].reverse().find((m) => m <= days) ?? 0
  return { target, prev }
}

// ── Streaks ────────────────────────────────────────────────────────────────

export const slips = (r: RecoveryState): SlipEvent[] =>
  r.events.filter((e): e is SlipEvent => e.kind === 'slip' && e.at >= r.startedAt).sort((a, b) => a.at.localeCompare(b.at))

export const urges = (r: RecoveryState): UrgeEvent[] => r.events.filter((e): e is UrgeEvent => e.kind === 'urge').sort((a, b) => a.at.localeCompare(b.at))

export const checkIns = (r: RecoveryState): CheckInEvent[] =>
  r.events.filter((e): e is CheckInEvent => e.kind === 'checkin').sort((a, b) => a.day.localeCompare(b.day))

/** When the current clean streak began. */
export function streakStart(r: RecoveryState): string {
  const s = slips(r)
  return s.length ? s[s.length - 1].at : r.startedAt
}

export interface CleanStreak {
  /** Milliseconds clean. */
  ms: number
  /** Whole days clean. */
  days: number
  hours: number
  minutes: number
  bestDays: number
  /** Every clean run in days, oldest first (the last is the current one). */
  runs: number[]
}

export function cleanStreak(r: RecoveryState, now: Date = new Date()): CleanStreak {
  const marks = [r.startedAt, ...slips(r).map((s) => s.at)].map((x) => new Date(x).getTime())
  const runs: number[] = []
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1] : now.getTime()
    runs.push(Math.max(0, Math.floor((end - marks[i]) / DAY)))
  }
  const ms = Math.max(0, now.getTime() - marks[marks.length - 1])
  return {
    ms,
    days: Math.floor(ms / DAY),
    hours: Math.floor((ms % DAY) / HOUR),
    minutes: Math.floor((ms % HOUR) / 60_000),
    bestDays: Math.max(0, ...runs),
    runs,
  }
}

export type DayState = 'clean' | 'slip' | 'today' | 'before' | 'future'

/** State of every calendar day: clean days have no slip. Today counts as clean only once it has a check-in or is over. */
export function dayStates(r: RecoveryState, now: Date = new Date()): Map<string, DayState> {
  const out = new Map<string, DayState>()
  const start = startOfDay(new Date(r.startedAt))
  const today = dayKey(now)
  const slipDays = new Set(slips(r).map((s) => dayKey(s.at)))
  for (let d = start; dayKey(d) <= today; d = addDays(d, 1)) {
    const k = dayKey(d)
    out.set(k, slipDays.has(k) ? 'slip' : k === today ? 'today' : 'clean')
  }
  return out
}

/** Clean days out of all finished days tracked (today isn't counted until it's over). */
export function cleanDayTotals(r: RecoveryState, now: Date = new Date()): { clean: number; tracked: number } {
  let clean = 0
  let tracked = 0
  for (const st of dayStates(r, now).values()) {
    if (st === 'today') continue
    tracked++
    if (st === 'clean') clean++
  }
  return { clean, tracked }
}

/** Calendar cells for the month containing `ref` (Monday first), with each day's state. */
export function monthCells(r: RecoveryState, ref: Date, now: Date = new Date()): Array<{ key: string; day: number; state: DayState } | null> {
  const states = dayStates(r, now)
  const first = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()
  const cells: Array<{ key: string; day: number; state: DayState } | null> = Array.from({ length: lead }, () => null)
  const today = dayKey(now)
  for (let d = 1; d <= days; d++) {
    const k = dayKey(new Date(ref.getFullYear(), ref.getMonth(), d))
    cells.push({ key: k, day: d, state: states.get(k) ?? (k > today ? 'future' : 'before') })
  }
  return cells
}

// ── Check-ins ──────────────────────────────────────────────────────────────

export const checkInFor = (r: RecoveryState, day: string): CheckInEvent | undefined => r.events.find((e): e is CheckInEvent => e.kind === 'checkin' && e.day === day)

/** Days in a row with a check-in, ending today (or yesterday, if today isn't done yet). */
export function checkInStreak(r: RecoveryState, now: Date = new Date()): number {
  const days = new Set(checkIns(r).map((c) => c.day))
  let d = startOfDay(now)
  if (!days.has(dayKey(d))) d = addDays(d, -1)
  let n = 0
  while (days.has(dayKey(d))) {
    n++
    d = addDays(d, -1)
  }
  return n
}

// ── Insights ───────────────────────────────────────────────────────────────

export const TIME_BLOCKS = [
  { label: 'Night', range: '12–4 am', from: 0 },
  { label: 'Early', range: '4–8 am', from: 4 },
  { label: 'Morning', range: '8 am–12', from: 8 },
  { label: 'Afternoon', range: '12–4 pm', from: 12 },
  { label: 'Evening', range: '4–8 pm', from: 16 },
  { label: 'Late', range: '8 pm–12', from: 20 },
] as const

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export interface Insights {
  urgesBeaten: number
  slips: number
  /** Share of urges ridden out, of all urges + slips, in the window. null with no data. */
  resistRate: number | null
  triggers: Array<{ label: string; count: number; slips: number }>
  times: Array<{ label: string; range: string; count: number; slips: number }>
  weekdays: Array<{ label: string; count: number; slips: number }>
  places: Array<{ label: string; count: number }>
  avgIntensity: number | null
  /** Urges this week vs. last week. */
  thisWeek: number
  lastWeek: number
}

export function insights(r: RecoveryState, now: Date = new Date(), windowDays = 30): Insights {
  const since = addDays(startOfDay(now), -windowDays + 1).toISOString()
  const u = urges(r).filter((e) => e.at >= since)
  const s = slips(r).filter((e) => e.at >= since)
  const all: Array<UrgeEvent | SlipEvent> = [...u, ...s]

  const trig = new Map<string, { count: number; slips: number }>()
  for (const e of all)
    for (const t of e.triggers) {
      const x = trig.get(t) ?? { count: 0, slips: 0 }
      x.count++
      if (e.kind === 'slip') x.slips++
      trig.set(t, x)
    }
  const times = TIME_BLOCKS.map((b) => ({ label: b.label, range: b.range, count: 0, slips: 0 }))
  const weekdays = WEEKDAYS.map((label) => ({ label, count: 0, slips: 0 }))
  const places = new Map<string, number>()
  for (const e of all) {
    const d = new Date(e.at)
    const tb = times[Math.floor(d.getHours() / 4)]
    const wd = weekdays[(d.getDay() + 6) % 7]
    tb.count++
    wd.count++
    if (e.kind === 'slip') {
      tb.slips++
      wd.slips++
    }
    if (e.place) places.set(e.place, (places.get(e.place) ?? 0) + 1)
  }
  const rated = all.filter((e) => e.intensity)
  const weekStart = addDays(startOfDay(now), -6).toISOString()
  const prevStart = addDays(startOfDay(now), -13).toISOString()
  const recent = [...urges(r), ...slips(r)]
  return {
    urgesBeaten: u.length,
    slips: s.length,
    resistRate: all.length ? u.length / all.length : null,
    triggers: [...trig].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    times,
    weekdays,
    places: [...places].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
    avgIntensity: rated.length ? rated.reduce((a, e) => a + (e.intensity ?? 0), 0) / rated.length : null,
    thisWeek: recent.filter((e) => e.at >= weekStart).length,
    lastWeek: recent.filter((e) => e.at >= prevStart && e.at < weekStart).length,
  }
}

/** The busiest time block, if there's a clear one. */
export function riskiestTime(i: Insights): (typeof i.times)[number] | null {
  const top = [...i.times].sort((a, b) => b.count - a.count)[0]
  return top && top.count >= 2 ? top : null
}

// ── Badges ─────────────────────────────────────────────────────────────────

export interface RecoveryBadge {
  id: string
  title: string
  body: string
  earned: boolean
}

export function recoveryBadges(r: RecoveryState, now: Date = new Date()): RecoveryBadge[] {
  const st = cleanStreak(r, now)
  const beaten = urges(r).length
  const comeback = st.runs.length > 1 && st.days >= 3
  const b = (id: string, title: string, body: string, earned: boolean): RecoveryBadge => ({ id, title, body, earned })
  return [
    b('day-1', 'Day one', '1 day clean', st.bestDays >= 1),
    b('week', 'One week', '7 days clean', st.bestDays >= 7),
    b('month', 'One month', '30 days clean', st.bestDays >= 30),
    b('ninety', 'Ninety', '90 days clean', st.bestDays >= 90),
    b('year', 'One year', '365 days clean', st.bestDays >= 365),
    b('urge-1', 'Wave rider', 'Rode out an urge', beaten >= 1),
    b('urge-10', 'Unshaken', '10 urges beaten', beaten >= 10),
    b('urge-50', 'Iron will', '50 urges beaten', beaten >= 50),
    b('plan', 'Battle plan', 'Made an if-then plan', r.plans.length >= 1),
    b('fortress', 'Fortress', 'Finished 5 setup steps', r.checklist.length >= 5),
    b('comeback', 'Comeback', '3 days clean after a slip', comeback),
    b('checkin-7', 'Showing up', '7 check-ins in a row', checkInStreak(r, now) >= 7),
  ]
}

// ── XP (added to the shared Floor rank) ────────────────────────────────────

/**
 * XP from recovery: milestones reached in each clean run, urges ridden out
 * (up to 3 a day, so logging can't be farmed) and one check-in a day.
 * Clean time counted before the user turned the feature on is capped at a year.
 */
export function recoveryXp(r: RecoveryState, now: Date = new Date()): { total: number; milestones: number; urges: number; checkins: number } {
  if (!r.enabled) return { total: 0, milestones: 0, urges: 0, checkins: 0 }
  let milestones = 0
  for (const run of cleanStreak(r, now).runs) for (const m of MILESTONES) if (run >= m) milestones += m >= 30 ? 150 : m >= 7 ? 75 : 25
  const perDay = new Map<string, number>()
  for (const u of urges(r)) perDay.set(dayKey(u.at), Math.min(3, (perDay.get(dayKey(u.at)) ?? 0) + 1))
  const urgeXp = [...perDay.values()].reduce((a, n) => a + n * 10, 0)
  const checkins = new Set(checkIns(r).map((c) => c.day)).size * 5
  return { total: milestones + urgeXp + checkins, milestones, urges: urgeXp, checkins }
}

// ── Sync merge ─────────────────────────────────────────────────────────────

const TOMBSTONE_CAP = 500

/** Merge two copies (this device and the account): newest plan wins, entries merge by id. */
export function mergeRecovery(local: RecoveryState, remote: Partial<RecoveryState> | undefined | null): RecoveryState {
  if (!remote || typeof remote !== 'object') return local
  const r = { ...defaultRecovery(local.startedAt), ...remote, events: remote.events ?? [], deletedIds: remote.deletedIds ?? [] }
  const profile = r.profileUpdatedAt > local.profileUpdatedAt ? r : local
  const deleted = new Set([...local.deletedIds, ...r.deletedIds])
  const byId = new Map<string, RecoveryEvent>()
  for (const e of [...local.events, ...r.events]) {
    if (deleted.has(e.id)) continue
    const have = byId.get(e.id)
    if (!have || e.updatedAt > have.updatedAt) byId.set(e.id, e)
  }
  // Two devices may each have a check-in for the same day: keep the newer one.
  const checkinByDay = new Map<string, CheckInEvent>()
  const events: RecoveryEvent[] = []
  for (const e of byId.values()) {
    if (e.kind !== 'checkin') {
      events.push(e)
      continue
    }
    const have = checkinByDay.get(e.day)
    if (!have || e.updatedAt > have.updatedAt) checkinByDay.set(e.day, e)
  }
  events.push(...checkinByDay.values())
  events.sort((a, b) => a.at.localeCompare(b.at))
  return {
    enabled: profile.enabled,
    goal: profile.goal,
    startedAt: profile.startedAt,
    targetDays: profile.targetDays,
    reasons: profile.reasons,
    plans: profile.plans,
    checklist: profile.checklist,
    letter: profile.letter,
    partnerName: profile.partnerName,
    partnerPhone: profile.partnerPhone,
    profileUpdatedAt: profile.profileUpdatedAt,
    events,
    deletedIds: [...deleted].slice(-TOMBSTONE_CAP),
  }
}

export interface RecoveryLesson {
  id: string
  title: string
  tag: string
  summary: string
  points: string[]
  discreetTitle: string
  discreetSummary: string
  discreetPoints: string[]
}

export const RECOVERY_LESSONS: RecoveryLesson[] = [
  {
    id: 'dopamine',
    title: 'How porn hijacks dopamine & tolerance',
    tag: 'Brain science',
    summary: 'Endless novelty floods reward pathways, leaving everyday drive dull and normal intimacy under-stimulating.',
    points: [
      'Supernormal novelty triggers bigger dopamine spikes than real life, so the brain gradually down-regulates dopamine receptors to compensate.',
      'In the first 3–14 days without it, boredom, restlessness and strong cravings peak while receptors start rebalancing.',
      'Cravings are temporary chemical signals, not orders. Each urge you ride out weakens the cue-to-habit loop.',
    ],
    discreetTitle: 'How habits hijack focus & reward',
    discreetSummary: 'High-stimulation loops flood reward pathways, leaving everyday focus dull and patience thin.',
    discreetPoints: [
      'Constant novelty triggers rapid dopamine spikes, so your baseline motivation feels flat without quick hits.',
      'In the first 3–14 days after stopping, restlessness and cravings peak while your baseline resets.',
      'Cravings are temporary signals, not commands. Each urge you ride out weakens the loop.',
    ],
  },
  {
    id: 'pied-pelvic',
    title: 'Erections, stamina & the pelvic floor',
    tag: 'Sexual health',
    summary: 'Quitting porn and training your pelvic floor work together to restore real-world erection quality and control.',
    points: [
      'Porn-induced erectile trouble (PIED) happens when your arousal system expects extreme visual novelty instead of touch and presence with a partner.',
      'Compulsive sessions also keep the pelvic floor chronically tense (or pair with a tight "death grip"), which can cause fast ejaculation or weaker rigidity.',
      'In weeks 2–6 many men notice a "flatline" (temporarily low libido). That is normal nervous-system recovery—keep doing your Floor sessions and reverse Kegels without testing yourself with porn.',
    ],
    discreetTitle: 'Physical recovery & calm training',
    discreetSummary: 'Stepping away from screens and training breath and release restore steady physical control.',
    discreetPoints: [
      'High-stimulation habits keep the nervous system on edge and train fast, shallow tension patterns.',
      'Pairing daily breaks from screens with slow breathing and relaxation keeps muscle tension balanced.',
      'Periods of flat energy in weeks 2–6 are normal recalibration—stay steady with your routine.',
    ],
  },
  {
    id: 'urge-wave',
    title: 'Urge surfing & the "just one peek" trap',
    tag: 'Cravings',
    summary: 'Urges rise like a wave, crest in minutes, and fall if you do not feed them with a peek.',
    points: [
      'Checking "safe" thirst traps, social feeds or old tabs spikes dopamine just enough to make resisting 10× harder.',
      'Use the 10-minute rule: open SOS, breathe slowly with a pelvic-floor drop, change rooms, and wait 10 minutes before making any decision.',
      'Watch out for HALT states—Hungry, Angry, Lonely, Tired—plus boredom and late-night scrolling.',
    ],
    discreetTitle: 'Riding out waves & avoiding peeks',
    discreetSummary: 'Impulses rise like a wave, peak in minutes, and fade if you do not feed them.',
    discreetPoints: [
      'Checking borderline feeds keeps the craving loop active and makes stopping 10× harder.',
      'Use the 10-minute rule: open SOS, breathe slowly, change rooms, and wait 10 minutes.',
      'Watch out for HALT states—Hungry, Angry, Lonely, Tired—plus boredom and late-night scrolling.',
    ],
  },
  {
    id: 'slip-recovery',
    title: 'If you slip: stop the binge cycle',
    tag: 'Mindset',
    summary: 'One slip does not erase weeks of brain healing. Shame fuels binges; curiosity fixes the leak.',
    points: [
      'The "what-the-hell effect" turns a single slip into a multi-day binge when you decide all progress is ruined. It is not.',
      'Every clean day you logged still built real neural pathways and self-awareness.',
      'Log the slip calmly, spot the exact trigger, time and place, and add one concrete If-Then rule before moving on.',
    ],
    discreetTitle: 'If you have a setback: stop the spiral',
    discreetSummary: 'One setback does not erase weeks of progress. Shame fuels spirals; curiosity fixes the leak.',
    discreetPoints: [
      'Turning one setback into a week-long slide happens when you feel everything is ruined. It is not.',
      'Every clean day you completed still strengthened your baseline habits.',
      'Log what happened calmly, spot the trigger and time, and update one If-Then rule.',
    ],
  },
  {
    id: 'goal-modes',
    title: 'No porn vs. hard mode (no porn or MO)',
    tag: 'Strategy',
    summary: 'Understanding both goals so you pick what genuinely fits your recovery.',
    points: [
      '"No porn" removes all pornography and arousing screen media while allowing occasional healthy, unhurried masturbation focused on physical sensation without fantasies of porn.',
      '"No porn or masturbation" (a 30–90 day reboot) gives overly desensitized arousal circuits a quiet reset and breaks the habit of reaching for release whenever stressed or bored.',
      'Whichever mode you pick, avoid rushing to finish or clenching hard—keep your belly and pelvic floor relaxed.',
    ],
    discreetTitle: 'Standard focus vs. strict reset',
    discreetSummary: 'Understanding both modes so you choose what fits your recovery.',
    discreetPoints: [
      '"Daily focus" removes the main trigger habit while keeping expectations realistic.',
      '"Strict reset" gives your system a full 30–90 day quiet period to reset baseline habits.',
      'Whichever mode you pick, prioritize sleep, movement, and calm breathing.',
    ],
  },
]

export interface HelpResource {
  name: string
  detail: string
  contact: string
  url?: string
}

export const HELP_RESOURCES: HelpResource[] = [
  {
    name: 'Qualified sex therapist or CBT counsellor',
    detail: 'Helpful if compulsive use keeps returning despite blockers, or if anxiety/shame around intimacy persists.',
    contact: 'Search AASECT (US), COSRT (UK) or a local licensed CBT therapist',
  },
  {
    name: 'Urologist or men’s pelvic-health physio',
    detail: 'See a doctor if erection trouble persists beyond 8–12 weeks of clean time, if morning erections are absent, or if you have pelvic pain.',
    contact: 'Use Floor’s Printable Clinical Summary under Reports → Doctor or physio',
  },
  {
    name: 'SAMHSA National Helpline (US)',
    detail: 'Free, confidential 24/7 treatment referral and information service for behavioral/addiction support.',
    contact: 'Call or text 1-800-662-4357',
  },
  {
    name: '988 Suicide & Crisis Lifeline (US & Canada)',
    detail: 'If urges or shame ever spiral into hopelessness or thoughts of self-harm, talk to someone immediately.',
    contact: 'Call or text 988 (UK: NHS 111 / Samaritans 116 123)',
  },
  {
    name: 'SMART Recovery',
    detail: 'Free, science-based (CBT/REBT) peer support meetings for breaking compulsive habits without dogma.',
    contact: 'smartrecovery.org',
    url: 'https://smartrecovery.org',
  },
]

/** Earliest start date allowed when backdating clean time. */
export const earliestStart = (now: Date = new Date()) => addDays(startOfDay(now), -365)

