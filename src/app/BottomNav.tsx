import { NavLink } from 'react-router'
import { Icon, type IconName } from '@/components/ui'
import { cx } from '@/lib/cx'

const ITEMS: Array<{ to: string; label: string; icon: IconName }> = [
  { to: '/', label: 'Today', icon: 'home' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/journal', label: 'Journal', icon: 'journal' },
  { to: '/programs', label: 'Programs', icon: 'layers' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

export function BottomNav() {
  return (
    <nav aria-label="Main" className="no-print fixed bottom-0 inset-x-0 z-30 glass border-t border-line pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto max-w-xl grid grid-cols-5">
        {ITEMS.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.to === '/'}
              className={({ isActive }) =>
                cx('flex flex-col items-center gap-1 pt-2.5 pb-2 text-[0.7rem] font-medium transition-colors', isActive ? 'text-ink' : 'text-ink-3 hover:text-ink-2')
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid place-items-center h-7 w-12 rounded-full transition-colors', isActive && 'bg-surface-2')}>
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
