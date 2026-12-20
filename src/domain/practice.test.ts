import { describe, expect, it } from 'vitest'
import {
  defaultPractice,
  generateImaginationPrompt,
  mergePractice,
  practiceStats,
  practiceXp,
  SENSUAL_SCENES,
  type PracticeSession,
  type SavedStory,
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

const story = (id: string, title: string, updatedAt: string): SavedStory => ({
  id,
  title,
  body: 'Warm slow story text.',
  createdAt: iso('2026-12-01'),
  updatedAt,
})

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

  it('merges sessions and stories while respecting tombstones', () => {
    const local = {
      ...defaultPractice(),
      sessions: [session('a', '2026-12-01'), session('x', '2026-12-02')],
      deletedSessionIds: ['b'],
      stories: [story('s1', 'Old', iso('2026-12-01'))],
      deletedStoryIds: ['s-del'],
    }
    const remote = {
      ...defaultPractice(),
      sessions: [session('b', '2026-12-03'), session('c', '2026-12-04')],
      deletedSessionIds: ['x'],
      stories: [story('s1', 'Newer', iso('2026-12-05')), story('s-del', 'Gone', iso('2026-12-02'))],
    }
    const merged = mergePractice(local, remote)
    expect(merged.sessions.map((x) => x.id)).toEqual(['a', 'c'])
    expect(merged.stories).toHaveLength(1)
    expect(merged.stories[0].title).toBe('Newer')
  })

  it('provides sensual reading scenes and prompt generator', () => {
    expect(SENSUAL_SCENES.length).toBeGreaterThanOrEqual(10)
    for (const sc of SENSUAL_SCENES) {
      expect(sc.paragraphs.length).toBeGreaterThanOrEqual(3)
    }
    const p1 = generateImaginationPrompt(1)
    const p2 = generateImaginationPrompt(10)
    expect(p1.length).toBeGreaterThan(30)
    expect(p1).not.toBe(p2)
  })
})
