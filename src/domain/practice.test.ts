import { describe, expect, it } from 'vitest'
import {
  cleanPractice,
  defaultPractice,
  hasOldStories,
  mergePractice,
  practiceStats,
  practiceXp,
  type PracticeSession,
} from './practice'

const iso = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString()

const session = (id: string, day: string, extra: Partial<PracticeSession> = {}): PracticeSession => ({
  id,
  at: iso(day),
  activeSeconds: 420,
  totalSeconds: 500,
  plateaus: 3,
  response: 'firm',
  pace: 'light',
  pornFree: true,
  updatedAt: iso(day),
  ...extra,
})

/** What the removed reading library used to save. */
const oldStories = { stories: [{ id: 's1', title: 'Old', body: 'Text.' }], deletedStoryIds: ['s0'] }

describe('practice domain', () => {
  it('computes stats within the window', () => {
    const list = [
      session('a', '2026-12-10', { activeSeconds: 300, plateaus: 2, response: 'partial', pace: 'light' }),
      session('b', '2026-12-15', { activeSeconds: 600, plateaus: 4, response: 'firm', pace: 'medium' }),
      session('old', '2026-09-01', { activeSeconds: 900 }),
    ]
    const st = practiceStats(list, new Date(iso('2026-12-20')), 30)
    expect(st.count).toBe(2)
    expect(st.avgActiveSeconds).toBe(450)
    expect(st.bestActiveSeconds).toBe(600)
    expect(st.avgPlateaus).toBe(3)
    expect(st.firmRate).toBe(0.5)
    expect(st.lightPaceRate).toBe(0.5)
  })

  it('caps XP at one mindful porn-free session per day', () => {
    const p = {
      ...defaultPractice(),
      sessions: [
        session('a', '2026-12-10', { activeSeconds: 180, pornFree: true }),
        session('b', '2026-12-10', { activeSeconds: 300, pornFree: true }),
        session('short', '2026-12-11', { activeSeconds: 60, pornFree: true }),
        session('porn', '2026-12-12', { activeSeconds: 300, pornFree: false }),
      ],
    }
    expect(practiceXp(p)).toBe(20)
  })

  it('merges sessions while respecting tombstones', () => {
    const local = {
      ...defaultPractice(),
      sessions: [session('a', '2026-12-01'), session('x', '2026-12-02')],
      deletedSessionIds: ['b'],
    }
    const remote = {
      ...defaultPractice(),
      sessions: [session('b', '2026-12-03'), session('c', '2026-12-04')],
      deletedSessionIds: ['x'],
    }
    const merged = mergePractice(local, remote)
    expect(merged.sessions.map((x) => x.id)).toEqual(['a', 'c'])
  })

  it('deletes old saved stories and keeps everything else', () => {
    const saved = { ...defaultPractice(), warmupSeconds: 90, sessions: [session('a', '2026-12-01')], deletedSessionIds: ['x'], ...oldStories }
    expect(hasOldStories(saved)).toBe(true)
    const clean = cleanPractice(saved)
    expect(clean).toEqual({ warmupSeconds: 90, pauseSeconds: 35, sessions: saved.sessions, deletedSessionIds: ['x'] })
    expect(hasOldStories(clean)).toBe(false)
    expect(cleanPractice(undefined)).toEqual(defaultPractice())
  })

  it('does not bring stories back from an account that still has them', () => {
    const remote = { ...defaultPractice(), sessions: [session('b', '2026-12-03')], ...oldStories }
    const merged = mergePractice(defaultPractice(), remote)
    expect(merged.sessions.map((x) => x.id)).toEqual(['b'])
    expect(hasOldStories(merged)).toBe(false)
  })
})
