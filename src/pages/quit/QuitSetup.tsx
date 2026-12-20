import { useState } from 'react'
import { Button, Card, Icon, Page, PageHeader, SectionTitle } from '@/components/ui'
import { startRecovery } from '@/data/recovery'
import { earliestStart, REASON_IDEAS, type QuitGoal } from '@/domain/recovery'
import { dayKey } from '@/domain/stats'
import { cx } from '@/lib/cx'
import { quitCopy } from './labels'

const TARGETS = [14, 30, 60, 90, 365]

export function QuitSetup({ discreet }: { discreet: boolean }) {
  const copy = quitCopy(discreet)
  const [goal, setGoal] = useState<QuitGoal>('porn')
  const [targetDays, setTargetDays] = useState(90)
  const [startDate, setStartDate] = useState(() => dayKey(new Date()))
  const [reasons, setReasons] = useState<string[]>([])
  const [customReason, setCustomReason] = useState('')

  const today = dayKey(new Date())
  const minDate = dayKey(earliestStart())

  const toggleReason = (r: string) => setReasons((list) => (list.includes(r) ? list.filter((x) => x !== r) : [...list, r]))

  const addCustom = () => {
    const clean = customReason.trim()
    if (!clean) return
    if (!reasons.includes(clean)) setReasons([...reasons, clean])
    setCustomReason('')
  }

  const begin = () => {
    const chosenStart =
      startDate === today ? new Date().toISOString() : new Date(`${startDate}T00:00:00`).toISOString()
    startRecovery({ goal, startedAt: chosenStart, targetDays, reasons })
  }

  return (
    <Page size="narrow">
      <PageHeader title={copy.title} subtitle={copy.subtitle} />

      <Card tone="accent" className="mb-6">
        <div className="flex gap-3">
          <Icon name="shield" className="text-accent shrink-0 mt-0.5" />
          <div className="text-sm text-ink-2">
            <p className="font-medium text-ink">
              {discreet ? 'Pair daily focus with your routine' : 'Why pair quitting porn with Floor'}
            </p>
            <p className="mt-1">
              {discreet
                ? 'Stepping away from high-stimulation triggers calms your nervous system and keeps your daily progress steady. Everything syncs privately with your account.'
                : 'Cutting out porn calms over-stimulated arousal pathways, improves real-partner rigidity, and prevents chronic pelvic-floor tension—amplifying your Floor training.'}
            </p>
          </div>
        </div>
      </Card>

      <SectionTitle>1 · Choose your goal</SectionTitle>
      <div role="radiogroup" aria-label="Goal" className="grid gap-2.5">
        {(['porn', 'porn-mo'] as QuitGoal[]).map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={goal === g}
            onClick={() => setGoal(g)}
            className={cx(
              'rounded-2xl border px-4 py-3.5 text-left transition-colors',
              goal === g ? 'border-transparent bg-surface-2 ring-2 ring-accent' : 'border-line bg-surface hover:bg-surface-2',
            )}
          >
            <span className="block font-medium">{copy.goalLabel(g)}</span>
            <span className="block text-sm text-ink-3 mt-0.5">{copy.goalDesc(g)}</span>
          </button>
        ))}
      </div>

      <SectionTitle>2 · First target milestone</SectionTitle>
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Target days">
        {TARGETS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={targetDays === d}
            onClick={() => setTargetDays(d)}
            className={cx(
              'rounded-2xl border py-2.5 text-center transition-colors tabular',
              targetDays === d ? 'border-transparent bg-surface-2 ring-2 ring-accent text-ink' : 'border-line bg-surface text-ink-2 hover:bg-surface-2',
            )}
          >
            <span className="block font-display text-lg leading-none">{d}</span>
            <span className="block text-[0.65rem] text-ink-3 mt-1">days</span>
          </button>
        ))}
      </div>

      <SectionTitle>3 · When did your streak start?</SectionTitle>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium">{startDate === today ? 'Starting right now' : `Backdated to ${startDate}`}</div>
          <div className="text-xs text-ink-3 mt-0.5">Already have clean days behind you? Pick your start date.</div>
        </div>
        <input
          type="date"
          value={startDate}
          min={minDate}
          max={today}
          aria-label="Clean streak start date"
          onChange={(e) => e.target.value && setStartDate(e.target.value)}
          className="bg-surface-2 border border-line rounded-xl h-10 px-3 text-sm text-ink tabular"
        />
      </Card>

      {!discreet && (
        <>
          <SectionTitle>4 · Your reasons (shown during urges)</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {REASON_IDEAS.map((r) => {
              const on = reasons.includes(r)
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleReason(r)}
                  className={cx(
                    'rounded-full px-3.5 py-1.5 text-xs border transition-colors text-left',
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
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())}
              placeholder="Add your own reason..."
              aria-label="Custom reason"
              className="flex-1 h-11 rounded-2xl border border-line bg-surface px-4 text-sm text-ink placeholder:text-ink-3"
            />
            <Button variant="secondary" onClick={addCustom} disabled={!customReason.trim()}>
              Add
            </Button>
          </div>
        </>
      )}

      <div className="mt-8">
        <Button block size="lg" onClick={begin}>
          <Icon name="shield" size={18} /> Start {discreet ? 'tracking' : 'my quit plan'}
        </Button>
      </div>
    </Page>
  )
}
