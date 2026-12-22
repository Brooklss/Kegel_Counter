import { useEffect, useState } from 'react'
import { Button, Sheet, Slider } from '@/components/ui'
import { logSlip, logUrge, useRecovery } from '@/data/recovery'
import { PLACES, triggerLabel, TRIGGERS, urges } from '@/domain/recovery'
import { dayKey } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { quitCopy } from './labels'

export function LogUrgeSheet({
  open,
  sos = false,
  discreet,
  onClose,
  onSaved,
}: {
  open: boolean
  sos?: boolean
  discreet: boolean
  onClose: () => void
  onSaved?: () => void
}) {
  const copy = quitCopy(discreet)
  const recovery = useRecovery()
  // Only the first three a day earn XP (see recoveryXp).
  const earnsXp = urges(recovery).filter((u) => dayKey(u.at) === dayKey(new Date())).length < 3
  const [intensity, setIntensity] = useState(3)
  const [triggers, setTriggers] = useState<string[]>([])
  const [place, setPlace] = useState<string | undefined>()
  const [note, setNote] = useState('')

  useEffect(() => {
    if (open) {
      setIntensity(3)
      setTriggers([])
      setPlace(undefined)
      setNote('')
    }
  }, [open])

  const toggle = (t: string) => setTriggers((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))

  const save = () => {
    logUrge({ intensity, triggers, place, sos, note: note.trim() || undefined })
    onSaved?.()
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Log ${copy.urgeNoun} beaten${earnsXp ? ' (+10 XP)' : ''}`}>
      <p className="text-sm text-ink-2 mb-4">
        Well done. Add what set it off, so you can see your patterns later.
      </p>

      <Slider
        label="Strength"
        value={intensity}
        min={1}
        max={5}
        step={1}
        format={(v) => `${v} / 5`}
        hint={['Mild', 'Very strong']}
        onChange={setIntensity}
      />

      <div className="mt-4">
        <div className="text-xs text-ink-3 mb-2">What triggered it?</div>
        <div className="flex flex-wrap gap-1.5">
          {TRIGGERS.map((t) => {
            const on = triggers.includes(t)
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t)}
                className={cx(
                  'rounded-full px-3 py-1 text-xs border transition-colors',
                  on ? 'bg-surface-2 border-accent/60 text-ink' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
                )}
              >
                {triggerLabel(t, discreet)}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4">
        <div className="text-xs text-ink-3 mb-2">Where were you?</div>
        <div className="flex flex-wrap gap-1.5">
          {PLACES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={place === p}
              onClick={() => setPlace(place === p ? undefined : p)}
              className={cx(
                'rounded-full px-3 py-1 text-xs border transition-colors',
                place === p ? 'bg-surface-2 border-accent/60 text-ink' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="What helped you get past it? (optional)"
        aria-label="Note"
        className="mt-4 w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink placeholder:text-ink-3"
      />

      <div className="grid gap-2 mt-5">
        <Button onClick={save}>Save victory</Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}

export function LogSlipSheet({
  open,
  discreet,
  onClose,
  onSaved,
}: {
  open: boolean
  discreet: boolean
  onClose: () => void
  onSaved?: () => void
}) {
  const copy = quitCopy(discreet)
  const [triggers, setTriggers] = useState<string[]>([])
  const [place, setPlace] = useState<string | undefined>()
  const [lesson, setLesson] = useState('')
  const [note, setNote] = useState('')
  const [when, setWhen] = useState<'now' | 'earlier'>('now')
  const [customAt, setCustomAt] = useState('')
  const nowLocal = () => {
    const now = new Date()
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  }

  useEffect(() => {
    if (open) {
      setTriggers([])
      setPlace(undefined)
      setLesson('')
      setNote('')
      setWhen('now')
      setCustomAt(nowLocal())
    }
  }, [open])

  const toggle = (t: string) => setTriggers((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))

  const startedAt = useRecovery().startedAt
  const tooEarly = when === 'earlier' && !!customAt && new Date(customAt).toISOString() < startedAt

  const save = () => {
    const raw = when === 'earlier' && customAt ? new Date(customAt) : null
    const at = raw && raw.getTime() <= Date.now() ? raw.toISOString() : undefined
    logSlip({
      triggers,
      place,
      lesson: lesson.trim() || undefined,
      note: note.trim() || undefined,
      at,
    })
    onSaved?.()
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={`Log a ${copy.slipNoun}`}>
      <p className="text-sm text-ink-2 mb-4">
        It takes guts to log this. The timer starts again, but your clean days and best streak stay. Find what set you off and keep going.
      </p>

      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setWhen('now')}
          className={cx('flex-1 h-9 rounded-xl border text-xs font-medium', when === 'now' ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3')}
        >
          Just now
        </button>
        <button
          type="button"
          onClick={() => setWhen('earlier')}
          className={cx('flex-1 h-9 rounded-xl border text-xs font-medium', when === 'earlier' ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3')}
        >
          Pick time
        </button>
      </div>
      {when === 'earlier' && (
        <input
          type="datetime-local"
          value={customAt}
          max={nowLocal()}
          onChange={(e) => setCustomAt(e.target.value)}
          aria-label="When did it happen?"
          className="mb-4 w-full h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink tabular"
        />
      )}
      {tooEarly && <p className="-mt-2 mb-4 text-xs text-warn">That is before you started tracking, so it doesn't count. Pick a later time.</p>}

      <div>
        <div className="text-xs text-ink-3 mb-2">What led to it?</div>
        <div className="flex flex-wrap gap-1.5">
          {TRIGGERS.map((t) => {
            const on = triggers.includes(t)
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t)}
                className={cx(
                  'rounded-full px-3 py-1 text-xs border transition-colors',
                  on ? 'bg-surface-2 border-warn/60 text-ink' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
                )}
              >
                {triggerLabel(t, discreet)}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-4">
        <div className="text-xs text-ink-3 mb-2">Where?</div>
        <div className="flex flex-wrap gap-1.5">
          {PLACES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={place === p}
              onClick={() => setPlace(place === p ? undefined : p)}
              className={cx(
                'rounded-full px-3 py-1 text-xs border transition-colors',
                place === p ? 'bg-surface-2 border-warn/60 text-ink' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <label className="block mt-4">
        <span className="text-xs text-ink-3">Next time I will…</span>
        <input
          value={lesson}
          onChange={(e) => setLesson(e.target.value)}
          placeholder="e.g. Leave phone outside bedroom after 10 pm"
          className="mt-1 w-full h-11 rounded-2xl border border-line bg-surface px-4 text-sm text-ink placeholder:text-ink-3"
        />
      </label>

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="Any extra context (optional)"
        aria-label="Notes"
        className="mt-3 w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink placeholder:text-ink-3"
      />

      <div className="grid gap-2 mt-5">
        <Button onClick={save} disabled={tooEarly}>
          Save and start again
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  )
}
