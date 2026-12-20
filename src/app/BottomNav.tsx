import { NavLink } from 'react-router'
import { Icon, type IconName } from '@/components/ui'
import { useSettings } from '@/data/store'
import { cx } from '@/lib/cx'
import { useAppName } from './effects'
import { Flame, RankBadge, XpBar } from '@/components/game/GameUI'
import { useGame } from '@/components/game/useGame'

function useNavItems(): Array<{ to: string; label: string; icon: IconName }> {
  const { discreet } = useSettings()
  return [
    { to: '/', label: 'Today', icon: 'home' },
    { to: '/progress', label: 'Progress', icon: 'chart' },
    { to: '/programs', label: 'Programs', icon: 'layers' },
    { to: '/quit', label: discreet ? 'Focus' : 'Quit', icon: 'shield' },
    { to: '/settings', label: 'Settings', icon: 'settings' },
  ]
}

/** Tab bar at the bottom on phones and tablets. */
export function BottomNav() {
  const items = useNavItems()
  return (
    <nav aria-label="Main" className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 glass border-t border-line pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto max-w-xl grid grid-cols-5">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                cx('flex flex-col items-center gap-1 pt-2.5 pb-2 text-[0.7rem] font-medium transition-colors whitespace-nowrap', isActive ? 'text-ink' : 'text-ink-3 hover:text-ink-2')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid place-items-center h-7 w-11 rounded-full transition-colors', isActive && 'bg-surface-2')}>
                    <Icon name={it.icon} size={20} />
                  </span>
                  {it.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Sidebar on desktop (lg and up). */
export function SideNav() {
  const name = useAppName()
  const items = useNavItems()
  const game = useGame()
  return (
    <nav aria-label="Main" className="no-print hidden lg:flex fixed inset-y-0 left-0 z-30 w-60 flex-col border-r border-line glass px-4 py-6">
      <div className="flex items-center gap-2.5 px-3 mb-8">
        <span className="size-7 rounded-full bg-accent-gradient" aria-hidden="true" />
        <span className="font-display text-xl">{name}</span>
      </div>
      <ul className="grid gap-1">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink hover:bg-surface',
                )
              }
            >
              <Icon name={it.icon} size={20} />
              {it.label}
            </NavLink>
          </li>
        ))}
      </ul>
      <NavLink to="/achievements" className="mt-auto rounded-2xl border border-line bg-surface p-3 hover:bg-surface-2 transition-colors">
        <div className="flex items-center gap-3">
          <RankBadge level={game.rank.level} size={40} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{game.rank.title}</div>
            <div className="text-[0.7rem] text-ink-3 tabular">{game.rank.xp.toLocaleString()} XP</div>
          </div>
          <div className="flex items-center gap-0.5 text-sm font-semibold tabular" aria-label={`${game.streak.current}-day streak`}>
            <Flame tier={game.streak.tier} size={22} />
            {game.streak.current}
          </div>
        </div>
        <XpBar progress={game.rank.progress} className="mt-2.5 h-1.5" />
      </NavLink>
    </nav>
  )
}
