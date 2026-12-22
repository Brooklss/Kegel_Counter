import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, Icon, Page, PageHeader, Sheet } from '@/components/ui'
import { eraseRecovery, setLockPin, tryUnlock } from '@/data/recovery'

export function LockScreen({ discreet }: { discreet: boolean }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const navigate = useNavigate()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pin.trim()) return
    const ok = await tryUnlock(pin.trim())
    if (!ok) {
      setErr(true)
      setPin('')
    }
  }

  return (
    <Page size="narrow">
      <PageHeader title={discreet ? 'Focus' : 'Private section'} subtitle="Enter your PIN to view this section." />
      <Card className="p-6 text-center">
        <div className="mx-auto size-14 rounded-2xl bg-surface-2 border border-line grid place-items-center text-accent mb-4">
          <Icon name="lock" size={24} />
        </div>
        <form onSubmit={submit} className="grid gap-3 max-w-xs mx-auto">
          <label className="block text-left">
            <span className="sr-only">PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => {
                setErr(false)
                setPin(e.target.value.replace(/\s+/g, '').slice(0, 12))
              }}
              placeholder="Enter PIN"
              className="w-full h-12 rounded-2xl border border-line bg-surface-2 px-4 text-center text-lg tracking-[0.35em] text-ink tabular focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </label>
          {err && <p className="text-xs text-warn">Incorrect PIN. Try again.</p>}
          <Button type="submit" size="lg" disabled={!pin.trim()}>
            Unlock
          </Button>
        </form>
        <button type="button" onClick={() => setConfirmClear(true)} className="mt-5 text-xs text-ink-3 hover:text-ink-2">
          Forgot PIN?
        </button>
      </Card>
      <Button variant="secondary" block className="mt-3" onClick={() => navigate('/quit/sos')}>
        <Icon name="shield" size={18} /> Open SOS without a PIN
      </Button>

      <Sheet open={confirmClear} onClose={() => setConfirmClear(false)} title="Forgot your PIN?">
        <p className="text-sm text-ink-2">
          We can't show you your PIN. The only way to remove it is to delete all your {discreet ? 'Focus' : 'Quit'} data: streak, log, plans and notes. If you are
          signed in, it is deleted from your account and your other devices too. This can't be undone. Your workouts are not touched.
        </p>
        <div className="grid gap-2.5 mt-6">
          <Button
            variant="danger"
            onClick={() => {
              eraseRecovery()
              setConfirmClear(false)
            }}
          >
            Delete {discreet ? 'Focus' : 'Quit'} data and remove PIN
          </Button>
          <Button variant="secondary" onClick={() => setConfirmClear(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </Page>
  )
}

export function PinSheet({
  open,
  hasPin,
  onClose,
}: {
  open: boolean
  hasPin: boolean
  onClose: () => void
}) {
  const [pin, setPin] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  const reset = () => {
    setPin('')
    setConfirm('')
    setError(null)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = pin.trim()
    if (clean.length < 4) {
      setError('Use at least 4 digits or characters.')
      return
    }
    if (clean !== confirm.trim()) {
      setError('PINs do not match.')
      return
    }
    await setLockPin(clean)
    reset()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      title={hasPin ? 'Privacy PIN' : 'Set privacy PIN'}
    >
      <p className="text-sm text-ink-2 mb-4">
        Locks this section behind a PIN on this device (also auto-locks after 1 minute in the background). Your PIN is never uploaded to the cloud.
      </p>
      <form onSubmit={save} className="grid gap-3">
        <label className="block">
          <span className="text-xs text-ink-3">New PIN (4+ digits)</span>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => {
              setError(null)
              setPin(e.target.value.slice(0, 12))
            }}
            className="mt-1 w-full h-11 rounded-2xl border border-line bg-surface-2 px-4 text-ink tracking-[0.25em] tabular"
          />
        </label>
        <label className="block">
          <span className="text-xs text-ink-3">Confirm PIN</span>
          <input
            type="password"
            inputMode="numeric"
            value={confirm}
            onChange={(e) => {
              setError(null)
              setConfirm(e.target.value.slice(0, 12))
            }}
            className="mt-1 w-full h-11 rounded-2xl border border-line bg-surface-2 px-4 text-ink tracking-[0.25em] tabular"
          />
        </label>
        {error && <p className="text-xs text-warn">{error}</p>}
        <Button type="submit" className="mt-2">
          {hasPin ? 'Update PIN' : 'Enable PIN lock'}
        </Button>
        {hasPin && (
          <Button
            variant="danger"
            onClick={async () => {
              await setLockPin(null)
              reset()
              onClose()
            }}
          >
            Remove PIN lock
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            reset()
            onClose()
          }}
        >
          Cancel
        </Button>
      </form>
    </Sheet>
  )
}
