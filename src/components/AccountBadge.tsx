import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/data/auth'
import { useAppState } from '@/data/store'
import { pendingChanges, syncError, syncNow, useSyncStatus } from '@/data/sync'
import { cx } from '@/lib/cx'
import { platform } from '@/platform'
import { Button } from './ui/Button'
import { Icon } from './ui/Icon'

type Tone = 'ok' | 'pending' | 'error' | 'guest'

/**
 * Who you're signed in as, on every screen: Google avatar (or initials), a status dot,
 * and a popover with the account, sync state and quick actions.
 */
export function AccountBadge({ className }: { className?: string }) {
  const { user, cached } = useAuth()
  const state = useAppState()
  const status = useSyncStatus()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const pending = pendingChanges(state)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const tone: Tone = !user ? 'guest' : status === 'error' ? 'error' : status === 'offline' || cached || pending.workouts > 0 ? 'pending' : 'ok'
  const statusText = !user
    ? 'Guest mode · data stays on this device'
    : status === 'syncing'
      ? 'Syncing…'
      : status === 'error'
        ? `Sync error: ${syncError() ?? 'unknown'}`
        : status === 'offline' || cached
          ? pending.workouts
            ? `Offline · ${pending.workouts} ${pending.workouts === 1 ? 'workout' : 'workouts'} will sync when you're back online`
            : "Offline · changes will sync when you're back online"
          : pending.workouts
            ? `${pending.workouts} ${pending.workouts === 1 ? 'workout' : 'workouts'} waiting to sync`
            : state.lastSyncAt
              ? `Synced ${new Date(state.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Not synced yet'
  const label = user ? `Signed in as ${user.name ?? user.email ?? 'your account'}. ${statusText}` : `Guest mode. ${statusText}`

  return (
    <div ref={root} className={cx('no-print relative shrink-0', className)}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className="relative grid place-items-center size-10 rounded-full border border-line bg-surface hover:bg-surface-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Avatar user={user} size={34} />
        <StatusDot tone={tone} syncing={status === 'syncing'} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Account"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="absolute right-0 top-12 z-[60] w-72 origin-top-right glass border border-line rounded-2xl p-4 shadow-2xl text-left"
          >
            <div className="flex items-center gap-3">
              <Avatar user={user} size={44} />
              <div className="min-w-0">
                <div className="font-medium truncate">{user ? (user.name ?? user.email ?? 'Signed in') : 'Guest'}</div>
                <div className="text-xs text-ink-3 truncate">{user ? (user.email ?? 'Google account') : 'Not signed in'}</div>
              </div>
            </div>
            <div className="flex items-start gap-2 mt-3 text-xs text-ink-2">
              <StatusDot tone={tone} inline />
              <span>{statusText}</span>
            </div>
            <div className="grid gap-2 mt-4">
              {user ? (
                <Button size="sm" variant="secondary" disabled={status === 'syncing' || status === 'offline'} onClick={() => void syncNow()}>
                  <Icon name="share" size={16} /> Sync now
                </Button>
              ) : (
                platform.auth.available && (
                  <Button size="sm" variant="secondary" onClick={() => void platform.auth.signIn()}>
                    {platform.auth.methodLabel}
                  </Button>
                )
              )}
              <Link to="/settings" onClick={() => setOpen(false)} className="text-center text-sm text-ink-3 hover:text-ink-2 py-1.5">
                Account settings
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Avatar({ user, size }: { user: { name?: string; email?: string; avatarUrl?: string } | null; size: number }) {
  const [broken, setBroken] = useState(false)
  if (!user) {
    return (
      <span className="grid place-items-center rounded-full bg-surface-2 text-ink-3" style={{ width: size, height: size }}>
        <Icon name="user" size={Math.round(size * 0.55)} />
      </span>
    )
  }
  if (user.avatarUrl && !broken) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      className="grid place-items-center rounded-full bg-accent-gradient text-on-accent font-semibold"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      aria-hidden="true"
    >
      {initials(user)}
    </span>
  )
}

function initials(u: { name?: string; email?: string }): string {
  const src = u.name?.trim() || u.email?.split('@')[0] || '?'
  const parts = src.split(/[\s._-]+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}

const DOT: Record<Tone, string> = { ok: 'bg-good', pending: 'bg-warn', error: 'bg-[#ef4444]', guest: 'bg-ink-3' }

function StatusDot({ tone, syncing, inline }: { tone: Tone; syncing?: boolean; inline?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'rounded-full',
        DOT[tone],
        inline ? 'mt-1 size-2 shrink-0' : 'absolute -bottom-0.5 -right-0.5 size-3 ring-2 ring-[var(--bg)]',
        syncing && 'animate-pulse',
      )}
    />
  )
}
