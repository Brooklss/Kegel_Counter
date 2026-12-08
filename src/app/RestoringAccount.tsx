import { Button } from '@/components/ui'
import { useAuth } from '@/data/auth'
import { syncError, syncNow, useSyncStatus } from '@/data/sync'

/** Shown to a signed-in user whose account data hasn't reached this device yet. */
export function RestoringAccount({ onStartFresh }: { onStartFresh: () => void }) {
  const { user } = useAuth()
  const status = useSyncStatus()
  const stuck = status === 'error' || status === 'offline'
  return (
    <div className="min-h-dvh grid place-items-center px-6 pt-safe pb-safe">
      <div className="max-w-sm w-full text-center" role="status" aria-live="polite">
        <div className="relative size-24 mx-auto mb-8" aria-hidden="true">
          <div className="absolute inset-0 rounded-full bg-accent-gradient blur-xl opacity-50 orb-breathe" />
          <div className="absolute inset-4 rounded-full bg-accent-gradient orb-breathe" />
        </div>
        <h1 className="font-display text-3xl">{stuck ? "Couldn't reach your account" : 'Restoring your account'}</h1>
        <p className="text-ink-2 mt-3">
          {status === 'offline'
            ? "You're offline. Connect to the internet to load your training history."
            : status === 'error'
              ? `Something went wrong: ${syncError() ?? 'unknown error'}.`
              : `Loading the training history for ${user?.email ?? user?.name ?? 'your account'}.`}
        </p>
        {stuck && (
          <div className="grid gap-2.5 mt-8">
            <Button onClick={() => void syncNow()}>Try again</Button>
            <Button variant="ghost" onClick={onStartFresh}>
              Set up as a new user instead
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
