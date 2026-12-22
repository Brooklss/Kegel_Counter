import { useEffect, useMemo, useState } from 'react'
import { currentPlan } from '@/data/actions'
import { useAppState } from '@/data/store'
import { rankFor, streakStatus, weeklyQuests, xpLedger } from '@/domain/game'
import { practiceXp } from '@/domain/practice'
import { recoveryXp } from '@/domain/recovery'
import type { AppState } from '@/data/store'

/** Everything the game UI needs, derived from the session log. */
export function gameSnapshot(state: AppState, now = new Date()) {
  const target = currentPlan(state, now).params.sessionsPerDay
  const ledger = xpLedger(state.sessions, target, now)
  // Quit-tracker & start-stop practice XP count toward the same rank.
  const recovery = recoveryXp(state.recovery, now)
  const practice = practiceXp(state.practice)
  return {
    target,
    ledger,
    recovery,
    practice,
    rank: rankFor(ledger.total + recovery.total + practice, state.settings.discreet),
    streak: streakStatus(state.sessions, now),
    quests: weeklyQuests(state.sessions, now, target),
  }
}

export type GameSnapshot = ReturnType<typeof gameSnapshot>

export function useGame(): GameSnapshot {
  const state = useAppState()
  const minute = useMinute()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => gameSnapshot(state), [state, minute])
}

/** Re-renders once a minute so countdowns stay current. */
export function useMinute(): number {
  const [m, setM] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => {
    const t = setInterval(() => setM(Math.floor(Date.now() / 60000)), 30_000)
    return () => clearInterval(t)
  }, [])
  return m
}

export function formatLeft(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}
