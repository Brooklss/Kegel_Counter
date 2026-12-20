import type { QuitGoal } from '@/domain/recovery'

export function quitCopy(discreet: boolean) {
  return {
    tab: discreet ? 'Focus' : 'Quit',
    title: discreet ? 'Focus' : 'Quit porn',
    subtitle: discreet ? 'Build calm daily habits and stay on track.' : 'Track clean time, ride out urges, and rewire your habits.',
    streakNoun: discreet ? 'Focus streak' : 'Clean streak',
    cleanDay: discreet ? 'On track' : 'Clean day',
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
          ? 'Stay off distracting media while keeping balanced daily routines.'
          : 'Full 30–90 day quiet reset from high-stimulation triggers.'
        : g === 'porn'
          ? 'Cut out pornography and explicit feeds completely.'
          : 'Hard mode reboot: avoid both porn and solo masturbation while resetting sensitivity.',
  }
}
