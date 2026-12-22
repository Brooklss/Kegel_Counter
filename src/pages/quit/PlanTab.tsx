import { useEffect, useState } from 'react'
import { Badge, Button, Card, Icon, IconButton, SectionTitle, Sheet } from '@/components/ui'
import { addPlan, eraseRecovery, removePlan, toggleChecklist, updateRecovery } from '@/data/recovery'
import {
  CHECKLIST,
  cleanStreak,
  earliestStart,
  PLAN_IDEAS,
  REASON_IDEAS,
  type QuitGoal,
  type RecoveryState,
} from '@/domain/recovery'
import { dayKey } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { quitCopy } from './labels'
import { PinSheet } from './LockScreen'

const TARGETS = [14, 30, 60, 90, 365]

export function PlanTab({
  recovery,
  discreet,
  hasPin,
}: {
  recovery: RecoveryState
  discreet: boolean
  hasPin: boolean
}) {
  const copy = quitCopy(discreet)
  const [customReason, setCustomReason] = useState('')
  const [letter, setLetter] = useState(recovery.letter)
  const [letterSaved, setLetterSaved] = useState(false)
  const [when, setWhen] = useState('')
  const [then, setThen] = useState('')
  const [openItem, setOpenItem] = useState<string | null>(null)
  const [partnerName, setPartnerName] = useState(recovery.partnerName)
  const [partnerPhone, setPartnerPhone] = useState(recovery.partnerPhone)
  const [partnerSaved, setPartnerSaved] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [confirmErase, setConfirmErase] = useState(false)

  useEffect(() => {
    setLetter(recovery.letter)
    setPartnerName(recovery.partnerName)
    setPartnerPhone(recovery.partnerPhone)
  }, [recovery.letter, recovery.partnerName, recovery.partnerPhone])

  const toggleReason = (r: string) => {
    const next = recovery.reasons.includes(r) ? recovery.reasons.filter((x) => x !== r) : [...recovery.reasons, r]
    updateRecovery({ reasons: next })
  }

  const addCustomReason = () => {
    const clean = customReason.trim()
    if (!clean) return
    if (!recovery.reasons.includes(clean)) updateRecovery({ reasons: [...recovery.reasons, clean] })
    setCustomReason('')
  }

  const addIfThen = (e: React.FormEvent) => {
    e.preventDefault()
    if (!when.trim() || !then.trim()) return
    addPlan({ when: when.trim(), then: then.trim() })
    setWhen('')
    setThen('')
  }

  // Opens the phone's messages app with a draft; nothing is sent by Floor.
  const phone = recovery.partnerPhone.replace(/[^+\d]/g, '')
  const { days } = cleanStreak(recovery)
  const updateText = `Quick update: day ${days} of my ${recovery.targetDays}-day goal. Thanks for having my back.`
  const updateHref = phone ? `sms:${phone}?body=${encodeURIComponent(updateText)}` : null

  const checkDone = recovery.checklist.length
  const minDate = dayKey(earliestStart())
  const today = dayKey(new Date())
  const startDay = dayKey(recovery.startedAt)

  return (
    <>
      {/* Reasons */}
      {!discreet && (
        <>
          <SectionTitle>Why you’re doing this</SectionTitle>
          <Card>
            <p className="text-xs text-ink-3 mb-3">Shown during SOS moments to remind you what matters.</p>
            <div className="flex flex-wrap gap-1.5">
              {[...new Set([...REASON_IDEAS, ...recovery.reasons])].map((r) => {
                const on = recovery.reasons.includes(r)
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleReason(r)}
                    className={cx(
                      'rounded-full px-3 py-1.5 text-xs border transition-colors text-left',
                      on ? 'bg-surface-2 border-accent/60 text-ink' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
                    )}
                  >
                    {r}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2 mt-3">
              <input
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomReason())}
                placeholder="Add your own reason..."
                aria-label="Add custom reason"
                className="flex-1 h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink placeholder:text-ink-3"
              />
              <Button size="sm" variant="secondary" onClick={addCustomReason} disabled={!customReason.trim()}>
                Add
              </Button>
            </div>
          </Card>
        </>
      )}

      {/* Letter to self */}
      <SectionTitle>Note to yourself</SectionTitle>
      <Card>
        <p className="text-xs text-ink-3 mb-2">
          Write to your future self when you’re clear-headed. Read this in SOS when an impulse says “just once”.
        </p>
        <textarea
          value={letter}
          onChange={(e) => {
            setLetter(e.target.value)
            setLetterSaved(false)
          }}
          rows={3}
          placeholder="Remember how good you feel when you keep your word to yourself..."
          className="w-full rounded-2xl border border-line bg-surface-2 p-3 text-sm text-ink placeholder:text-ink-3"
        />
        <div className="flex items-center justify-between mt-2.5">
          <span className="text-xs text-good">{letterSaved ? 'Saved' : ''}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              updateRecovery({ letter: letter.trim() })
              setLetterSaved(true)
            }}
          >
            Save note
          </Button>
        </div>
      </Card>

      {/* If-Then plans */}
      <SectionTitle>If-Then battle plans</SectionTitle>
      <Card>
        <p className="text-xs text-ink-3 mb-3">Decide ahead of time what you will do when a trigger hits.</p>
        {recovery.plans.length > 0 && (
          <ul className="grid gap-2 mb-4">
            {recovery.plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-sm">
                <div>
                  <span className="text-ink-3">When </span>
                  <span className="text-ink font-medium">{p.when}</span>
                  <span className="text-ink-3"> → </span>
                  <span className="text-accent">{p.then}</span>
                </div>
                <IconButton label="Remove plan" className="size-8 shrink-0" onClick={() => removePlan(p.id)}>
                  <Icon name="close" size={16} />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addIfThen} className="grid gap-2">
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              placeholder="When… (e.g. I'm alone at night)"
              aria-label="When trigger"
              className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink placeholder:text-ink-3"
            />
            <input
              value={then}
              onChange={(e) => setThen(e.target.value)}
              placeholder="Then I will… (e.g. Do 20 push-ups)"
              aria-label="Then action"
              className="h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink placeholder:text-ink-3"
            />
          </div>
          <Button type="submit" size="sm" variant="secondary" disabled={!when.trim() || !then.trim()}>
            Add If-Then plan
          </Button>
        </form>

        {PLAN_IDEAS.some((idea) => !recovery.plans.some((p) => p.when === idea.when)) && (
          <div className="mt-4 pt-3 border-t border-line/70">
            <div className="text-xs text-ink-3 mb-2">Tap to add a quick preset:</div>
            <div className="flex flex-wrap gap-1.5">
              {PLAN_IDEAS.filter((idea) => !recovery.plans.some((p) => p.when === idea.when)).map((idea) => (
                <button
                  key={idea.when}
                  type="button"
                  onClick={() => addPlan(idea)}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2 hover:bg-surface-2 text-left"
                >
                  + {idea.when}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Environment checklist */}
      <SectionTitle
        action={
          <span className="text-xs text-ink-3 tabular">
            {checkDone}/{CHECKLIST.length} ready
          </span>
        }
      >
        Make it harder to slip
      </SectionTitle>
      <div className="grid gap-2">
        {CHECKLIST.map((item) => {
          const done = recovery.checklist.includes(item.id)
          const open = openItem === item.id
          return (
            <Card key={item.id} className="p-0 overflow-hidden">
              <div className="flex items-center gap-3 p-4">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={`Mark "${(discreet && item.discreetTitle) || item.title}" done`}
                  onClick={() => toggleChecklist(item.id)}
                  className={cx(
                    'size-6 rounded-lg border grid place-items-center shrink-0 transition-colors',
                    done ? 'bg-accent-gradient border-transparent text-on-accent' : 'border-line bg-surface-2 text-transparent',
                  )}
                >
                  <Icon name="check" size={14} strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenItem(open ? null : item.id)}
                  className="flex-1 text-left flex items-center justify-between gap-2 min-w-0"
                >
                  <span className={cx('font-medium text-sm', done && 'line-through text-ink-3')}>{(discreet && item.discreetTitle) || item.title}</span>
                  <Icon name={open ? 'chevronLeft' : 'chevronRight'} size={16} className={cx('text-ink-3 shrink-0', open && '-rotate-90')} />
                </button>
              </div>
              {open && <p className="pr-4 pb-4 pl-13 text-xs text-ink-2 leading-relaxed">{item.how}</p>}
            </Card>
          )
        })}
      </div>

      {/* Accountability partner */}
      <SectionTitle>Accountability partner</SectionTitle>
      <Card>
        <p className="text-xs text-ink-3 mb-3">
          Add someone you trust. You can text them with one tap from SOS.
        </p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs text-ink-3">Name</span>
            <input
              value={partnerName}
              onChange={(e) => {
                setPartnerName(e.target.value)
                setPartnerSaved(false)
              }}
              placeholder="e.g. Alex"
              className="mt-1 w-full h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-3">Phone number</span>
            <input
              type="tel"
              value={partnerPhone}
              onChange={(e) => {
                setPartnerPhone(e.target.value)
                setPartnerSaved(false)
              }}
              placeholder="+1 555 0100"
              className="mt-1 w-full h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink"
            />
          </label>
        </div>
        {updateHref && (
          <a
            href={updateHref}
            className="mt-3 flex items-center justify-center gap-2 h-11 rounded-2xl border border-line bg-surface-2 text-sm font-medium text-ink hover:bg-surface"
          >
            <Icon name="phone" size={16} /> Text {recovery.partnerName || 'them'} how you're doing
          </a>
        )}
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-good">{partnerSaved ? 'Saved' : ''}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              updateRecovery({ partnerName: partnerName.trim(), partnerPhone: partnerPhone.trim() })
              setPartnerSaved(true)
            }}
          >
            Save contact
          </Button>
        </div>
      </Card>

      {/* Settings & Privacy */}
      <SectionTitle>Plan settings &amp; privacy</SectionTitle>
      <Card className="grid gap-4">
        <div>
          <div className="text-xs text-ink-3 mb-2">Goal mode</div>
          <div className="grid sm:grid-cols-2 gap-2">
            {(['porn', 'porn-mo'] as QuitGoal[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => updateRecovery({ goal: g })}
                className={cx(
                  'rounded-xl border px-3 py-2.5 text-left text-sm',
                  recovery.goal === g ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line text-ink-3',
                )}
              >
                <div className="font-medium">{copy.goalLabel(g)}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs text-ink-3 mb-2">Target milestone</div>
          <div className="grid grid-cols-5 gap-1.5">
            {TARGETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => updateRecovery({ targetDays: d })}
                className={cx(
                  'h-9 rounded-xl border text-xs tabular',
                  recovery.targetDays === d ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink font-medium' : 'border-line text-ink-3',
                )}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line/60">
          <div>
            <div className="text-sm font-medium">Start date</div>
            <div className="text-xs text-ink-3">Your streak counts from here (or last {copy.slipNoun}).</div>
          </div>
          <input
            type="date"
            value={startDay}
            min={minDate}
            max={today}
            aria-label="Clean start date"
            onChange={(e) => {
              if (!e.target.value) return
              const iso = e.target.value === today ? new Date().toISOString() : new Date(`${e.target.value}T00:00:00`).toISOString()
              updateRecovery({ startedAt: iso })
            }}
            className="bg-surface-2 border border-line rounded-xl h-9 px-2.5 text-xs text-ink tabular"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line/60">
          <div>
            <div className="text-sm font-medium flex items-center gap-2">
              Privacy PIN lock {hasPin && <Badge tone="good">On</Badge>}
            </div>
            <div className="text-xs text-ink-3">Require a PIN to view this tab on this device.</div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setPinOpen(true)}>
            {hasPin ? 'Manage PIN' : 'Set PIN'}
          </Button>
        </div>

        <div className="pt-2 border-t border-line/60">
          <Button variant="danger" size="sm" block onClick={() => setConfirmErase(true)}>
            Erase all {discreet ? 'Focus' : 'Quit'} data
          </Button>
        </div>
      </Card>

      <PinSheet open={pinOpen} hasPin={hasPin} onClose={() => setPinOpen(false)} />

      <Sheet open={confirmErase} onClose={() => setConfirmErase(false)} title={`Erase all ${discreet ? 'Focus' : 'Quit'} data?`}>
        <p className="text-sm text-ink-2">
          This removes your streak, urges, check-ins, plans and PIN lock from this device and your synced account. Your Floor workouts stay untouched.
        </p>
        <div className="grid gap-2.5 mt-6">
          <Button
            variant="danger"
            onClick={() => {
              eraseRecovery()
              setConfirmErase(false)
            }}
          >
            Erase permanently
          </Button>
          <Button variant="secondary" onClick={() => setConfirmErase(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </>
  )
}
