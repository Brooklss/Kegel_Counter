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
  /** Everything logged up to this moment was erased by the user, on every device. */
  erasedAt?: string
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

/** Trigger name to show on screen; discreet mode avoids the one explicit word. */
export const triggerLabel = (t: string, discreet: boolean) => (discreet && t === 'Horny' ? 'Restless' : t)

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
  /** Neutral title for discreet mode. */
  discreetTitle?: string
  how: string
}

export const CHECKLIST: ChecklistItem[] = [
  {
    id: 'blocker-phone',
    title: 'Block adult sites on your phone',
    discreetTitle: 'Set up a blocker on your phone',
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
    how: 'Charge it in another room and use a cheap alarm clock. Being in bed with a phone late at night is a hard place to say no.',
  },
  {
    id: 'evenings',
    title: 'Plan your evenings',
    how: 'Have something to do in the hours when you usually slip: gym, a call, a game with friends, a book, an early night.',
  },
  {
    id: 'tell',
    title: 'Tell one person you trust',
    how: 'A friend, partner, brother or counsellor. Ask them to check in once a week. It gets easier when you are not hiding it.',
  },
  {
    id: 'body',
    title: 'Move every day',
    how: 'A walk, a workout or your Floor sessions. Moving helps with stress, and gives restless energy somewhere to go.',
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
  14: 'Two weeks. You have now handled every day of the week twice.',
  21: 'Three weeks. New routines are starting to stick.',
  30: 'A whole month. This is a big deal. Be proud.',
  45: 'Six weeks. Keep your guard up on good days too.',
  60: 'Two months. You are proving who you are.',
  90: 'Ninety days. The classic goal, and you got there.',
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

/** True when `now` falls in the time of day where most urges and slips happen. */
export function isRiskyNow(r: RecoveryState, now: Date = new Date()): boolean {
  const top = riskiestTime(insights(r, now))
  return !!top && TIME_BLOCKS[Math.floor(now.getHours() / 4)].label === top.label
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
  const erasedAt = [local.erasedAt, r.erasedAt].filter((x): x is string => !!x).sort().at(-1)
  const byId = new Map<string, RecoveryEvent>()
  for (const e of [...local.events, ...r.events]) {
    if (deleted.has(e.id) || (erasedAt && e.updatedAt <= erasedAt)) continue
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
    ...(erasedAt ? { erasedAt } : {}),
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
    id: 'habit',
    title: 'Why it is hard to stop',
    tag: 'Basics',
    summary: 'Porn becomes an automatic habit. Habits can be changed.',
    points: [
      'It works like a loop: something sets you off (bored, stressed, in bed), you watch, you feel better for a moment. Your brain learns to repeat it.',
      'There is always a new video, so there is no natural point where you stop.',
      'The first days can feel restless. Your mood and sleep may be off for a while. That is common, and it passes.',
      'You do not need endless willpower. Change what sets you off, and have something else ready to do.',
    ],
    discreetTitle: 'Why habits are hard to stop',
    discreetSummary: 'Habits run on autopilot. They can be changed.',
    discreetPoints: [
      'A habit is a loop: something sets you off, you act, you feel better for a moment. Your brain learns to repeat it.',
      'The first days can feel restless. That is common, and it passes.',
      'You do not need endless willpower. Change what sets you off, and have something else ready to do.',
    ],
  },
  {
    id: 'urge-wave',
    title: 'An urge is a wave',
    tag: 'Urges',
    summary: 'It comes up, gets strong, then goes down. You can wait it out.',
    points: [
      'You do not have to fight it or make it go away. Notice it, breathe slowly, and let it pass.',
      'Use the 10-minute rule: open SOS and wait 10 minutes before you decide anything. Still there? Do 10 more.',
      'Move your body. Stand up, leave the room, get cold water.',
      '"Just one look" is the trap. Stopping before you look is much easier than stopping after.',
    ],
    discreetTitle: 'An impulse is a wave',
    discreetSummary: 'It comes up, gets strong, then goes down. You can wait it out.',
    discreetPoints: [
      'You do not have to fight it. Notice it, breathe slowly, and let it pass.',
      'Use the 10-minute rule: open SOS and wait 10 minutes before you decide anything.',
      'Move your body. Stand up, leave the room, get cold water.',
    ],
  },
  {
    id: 'triggers',
    title: 'Know what sets you off',
    tag: 'Triggers',
    summary: 'Most urges start with a feeling, a place or a time.',
    points: [
      'Ask yourself: am I hungry, angry, lonely or tired? Fix that first.',
      'Boredom, stress, late nights and scrolling in bed are common ones too.',
      'Log your urges for two weeks. The Log tab will show your risky times and top triggers.',
      'Then make one If-Then plan for your biggest trigger.',
    ],
    discreetTitle: 'Know what sets you off',
    discreetSummary: 'Most impulses start with a feeling, a place or a time.',
    discreetPoints: [
      'Ask yourself: am I hungry, angry, lonely or tired? Fix that first.',
      'Log for two weeks. The Log tab will show your risky times and top triggers.',
      'Then make one If-Then plan for your biggest trigger.',
    ],
  },
  {
    id: 'slip-recovery',
    title: 'If you slip',
    tag: 'Slips',
    summary: 'One slip is one slip. Do not let it become a week.',
    points: [
      'The dangerous thought is "I ruined it, so I may as well keep going". You did not ruin it. Stop now and today still counts for something.',
      'Your clean days are still yours. The app keeps your best streak and your total.',
      'Being hard on yourself makes the next slip more likely. Talk to yourself like you would to a friend.',
      'Log it, find what set you off, and change one thing.',
    ],
    discreetTitle: 'If you have a setback',
    discreetSummary: 'One setback is one setback. Do not let it become a week.',
    discreetPoints: [
      'You did not ruin it. Stop now, and start again now.',
      'The days you did are still yours. The app keeps your best streak and your total.',
      'Log it, find what set you off, and change one thing.',
    ],
  },
  {
    id: 'erections',
    title: 'Porn and erections',
    tag: 'Sexual health',
    summary: 'Some men notice better erections after stopping. It is not the only cause.',
    points: [
      'Some men find it hard to stay hard with a partner after a lot of porn, and say it got better when they stopped. Studies do not all agree on this.',
      'Stress, poor sleep, alcohol, smoking and some medicines also cause erection problems.',
      'If it keeps happening for more than a few weeks, see a doctor. Do not wait to finish a streak. It can be an early sign of heart, blood pressure or sugar problems.',
      'Some men feel low sex drive for a while after they stop. It usually comes back. If it does not, ask a doctor.',
    ],
    discreetTitle: 'Your body and your health',
    discreetSummary: 'Changes in your body are worth checking.',
    discreetPoints: [
      'Stress, poor sleep, alcohol and smoking affect your whole body.',
      'If a health problem lasts more than a few weeks, see a doctor. Do not wait to finish a streak.',
    ],
  },
  {
    id: 'goal-modes',
    title: 'Which goal should I pick?',
    tag: 'Your goal',
    summary: 'No porn, or no porn and no masturbation. Both are fine.',
    points: [
      'Masturbation is normal and not bad for your health. Many men only want to stop porn.',
      'Some men take a break from both, because one always leads to the other for them.',
      'Pick the one you can keep. You can change it any time in the Plan tab.',
    ],
    discreetTitle: 'Which goal should I pick?',
    discreetSummary: 'Daily focus or strict reset. Both are fine.',
    discreetPoints: ['Pick the one you can keep.', 'You can change it any time in the Plan tab.'],
  },
]

export interface HelpResource {
  name: string
  detail: string
  /** Neutral text for discreet mode. */
  discreetDetail?: string
  contact: string
  url?: string
}

export const HELP_RESOURCES: HelpResource[] = [
  {
    name: 'In danger, or thinking about hurting yourself?',
    detail: 'Call your local emergency number now. In the US and Canada call or text 988. In the UK and Ireland call Samaritans on 116 123. In other countries, use this link to find a free helpline.',
    contact: 'findahelpline.com',
    url: 'https://findahelpline.com',
  },
  {
    name: 'A therapist',
    detail: 'A good step if you keep trying and cannot stop, or if it is hurting your relationship, work or mood. Look for one who works with compulsive sexual behaviour or uses CBT (a practical talking therapy).',
    discreetDetail: 'A good step if you keep trying and cannot change a habit, or if it is hurting your relationship, work or mood. Look for one who uses CBT (a practical talking therapy).',
    contact: 'Ask your doctor, or search near you',
  },
  {
    name: 'A doctor',
    detail: 'For erection problems that last more than a few weeks, pain, or feeling low most days.',
    discreetDetail: 'For any health problem that lasts more than a few weeks, pain, or feeling low most days.',
    contact: 'Your GP or family doctor',
  },
  {
    name: 'SMART Recovery',
    detail: 'Free group meetings, online and in person, for people changing any kind of habit.',
    contact: 'smartrecovery.org',
    url: 'https://smartrecovery.org',
  },
  {
    name: 'SAMHSA helpline (US only)',
    detail: 'Free and private, 24 hours a day. They help you find treatment and support near you.',
    contact: 'Call 1-800-662-4357',
  },
]

/** Earliest start date allowed when backdating clean time. */
export const earliestStart = (now: Date = new Date()) => addDays(startOfDay(now), -365)

