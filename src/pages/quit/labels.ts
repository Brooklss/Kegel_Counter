import type { QuitGoal } from '@/domain/recovery'

export function quitCopy(discreet: boolean) {
  return {
    tab: discreet ? 'Focus' : 'Quit',
    title: discreet ? 'Focus' : 'Quit porn',
    subtitle: discreet ? 'Build calm daily habits and stay on track.' : 'Track clean days, beat urges, and build better habits.',
    streakNoun: discreet ? 'Focus streak' : 'Clean streak',
    cleanDay: discreet ? 'On track' : 'Clean',
    cleanDays: discreet ? 'Good days' : 'Clean days',
    /** Badge text with neutral words in discreet mode. */
    badge: (s: string) => (discreet ? s.replace(/clean/g, 'on track').replace(/an urge/g, 'an impulse').replace(/urges/g, 'impulses').replace(/slip/g, 'setback') : s),
    urgeNoun: discreet ? 'distraction' : 'urge',
    urgeTitle: discreet ? 'Impulse' : 'Urge',
    urgesPlural: discreet ? 'impulses handled' : 'urges beaten',
    slipNoun: discreet ? 'setback' : 'slip',
    slipTitle: discreet ? 'Setback' : 'Slip',
    sosLabel: discreet ? 'Need a reset — SOS' : 'I have an urge — SOS',
    sosShort: 'SOS',
    goalLabel: (g: QuitGoal) =>
      discreet
        ? g === 'porn'
          ? 'Daily focus'
          : 'Strict reset'
        : g === 'porn'
          ? 'No porn'
          : 'No porn or masturbation',
    goalDesc: (g: QuitGoal) =>
      discreet
        ? g === 'porn'
          ? 'Stay off the things that distract you.'
          : 'A full break, for as long as you choose.'
        : g === 'porn'
          ? 'No porn sites, videos, pictures or explicit feeds.'
          : 'A full break from both. Sex with a partner is fine.',
  }
}
