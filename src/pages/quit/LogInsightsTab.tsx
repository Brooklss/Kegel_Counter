import { useMemo, useState } from 'react'
import { ChartCard } from '@/components/charts/ChartCard'
import { BarSeries } from '@/components/charts/Charts'
import { Badge, Button, Card, Icon, SectionTitle, Segmented, Sheet, Stat } from '@/components/ui'
import { deleteRecoveryEvent, updateRecoveryEvent } from '@/data/recovery'
import {
  insights,
  PLACES,
  riskiestTime,
  triggerLabel,
  TRIGGERS,
  type RecoveryEvent,
  type RecoveryState,
  type SlipEvent,
  type UrgeEvent,
} from '@/domain/recovery'
import { cx } from '@/lib/cx'
import { quitCopy } from './labels'

type WindowRange = '7' | '30' | '90'

export function LogInsightsTab({
  recovery,
  discreet,
  onOpenUrge,
  onOpenSlip,
}: {
  recovery: RecoveryState
  discreet: boolean
  onOpenUrge: () => void
  onOpenSlip: () => void
}) {
  const copy = quitCopy(discreet)
  const [days, setDays] = useState<WindowRange>('30')
  const [editing, setEditing] = useState<UrgeEvent | SlipEvent | null>(null)
  const [editTriggers, setEditTriggers] = useState<string[]>([])
  const [editPlace, setEditPlace] = useState<string | undefined>()
  const [editNote, setEditNote] = useState('')
  const [editLesson, setEditLesson] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const now = useMemo(() => new Date(), [recovery.events])
  const ins = useMemo(() => insights(recovery, now, Number(days)), [recovery, now, days])
  const risky = riskiestTime(ins)

  const timeline = useMemo(() => [...recovery.events].sort((a, b) => b.at.localeCompare(a.at)), [recovery.events])

  const openEdit = (ev: RecoveryEvent) => {
    if (ev.kind === 'checkin') return
    setEditing(ev)
    setEditTriggers(ev.triggers)
    setEditPlace(ev.place)
    setEditNote(ev.note ?? '')
    setEditLesson(ev.kind === 'slip' ? ev.lesson ?? '' : '')
    setConfirmDelete(false)
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Segmented
          label="Window"
          value={days}
          onChange={setDays}
          options={[
            { value: '7', label: '7 days' },
            { value: '30', label: '30 days' },
            { value: '90', label: '90 days' },
          ]}
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={onOpenUrge}>
            + {copy.urgeTitle}
          </Button>
          <Button size="sm" variant="secondary" onClick={onOpenSlip}>
            + {copy.slipTitle}
          </Button>
        </div>
      </div>

      {/* Overview Stats */}
      <Card className="grid grid-cols-2 sm:grid-cols-4 gap-5">
        <Stat label={copy.urgesPlural.replace(/^./, (c) => c.toUpperCase())} value={ins.urgesBeaten} />
        <Stat label={discreet ? 'Setbacks' : 'Slips'} value={ins.slips} />
        {ins.resistRate != null ? (
          <Stat label="Resisted" value={Math.round(ins.resistRate * 100)} unit="%" />
        ) : (
          <div>
            <div className="text-xs text-ink-3 mb-1">Resisted</div>
            <div className="font-display text-[1.75rem] leading-none text-ink-3">–</div>
          </div>
        )}
        <Stat
          label="Logged this week"
          value={ins.thisWeek}
          delta={{ value: ins.thisWeek - ins.lastWeek, goodWhenUp: false }}
        />
      </Card>

      {risky && (
        <Card className="mt-3 border-warn/40 flex items-start gap-3">
          <Icon name="compass" className="text-warn shrink-0 mt-0.5" />
          <div className="text-sm text-ink-2">
            <span className="font-medium text-ink">Your risky time: {risky.label} ({risky.range}).</span>{' '}
            {risky.count} of your logs are from these hours. Plan something else to do then.
          </div>
        </Card>
      )}

      <SectionTitle>Patterns</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2">
        <ChartCard
          title="By time of day"
          subtitle={`Last ${days} days`}
          rows={ins.times.some((t) => t.count > 0) ? ins.times : []}
          columns={[
            { key: 'label', label: 'Window' },
            { key: 'range', label: 'Hours' },
            { key: 'count', label: 'Total' },
            { key: 'slips', label: copy.slipTitle },
          ]}
        >
          <BarSeries
            data={ins.times}
            x="label"
            y="count"
            unit="events"
            labelFormat={(l) => {
              const found = ins.times.find((t) => t.label === l)
              return found ? `${found.label} (${found.range})` : l
            }}
          />
        </ChartCard>

        <ChartCard
          title="By day of week"
          subtitle={`Last ${days} days`}
          rows={ins.weekdays.some((w) => w.count > 0) ? ins.weekdays : []}
          columns={[
            { key: 'label', label: 'Day' },
            { key: 'count', label: 'Total' },
            { key: 'slips', label: copy.slipTitle },
          ]}
        >
          <BarSeries data={ins.weekdays} x="label" y="count" unit="events" color="var(--chart-2)" />
        </ChartCard>
      </div>

      {/* Triggers & Places */}
      <div className="grid gap-3 sm:grid-cols-2 mt-3">
        <Card>
          <h3 className="font-medium mb-3">Top triggers</h3>
          {ins.triggers.length === 0 ? (
            <p className="text-sm text-ink-3">Log {copy.urgeNoun}s or {copy.slipNoun}s with triggers to see what sets them off.</p>
          ) : (
            <ul className="grid gap-2.5">
              {ins.triggers.slice(0, 6).map((t) => {
                const pct = Math.max(8, (t.count / ins.triggers[0].count) * 100)
                return (
                  <li key={t.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-ink">{triggerLabel(t.label, discreet)}</span>
                      <span className="text-ink-3 tabular">
                        {t.count}
                        {t.slips > 0 ? ` (${t.slips} ${copy.slipNoun})` : ''}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-line overflow-hidden">
                      <div className="h-full rounded-full bg-accent-gradient" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="font-medium mb-3">Common places</h3>
          {ins.places.length === 0 ? (
            <p className="text-sm text-ink-3">Add a place when you log, and you will see where it happens most.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {ins.places.map((p) => (
                <div key={p.label} className="rounded-2xl border border-line bg-surface-2 px-3.5 py-2 text-sm">
                  <span className="font-medium">{p.label}</span>
                  <span className="text-ink-3 ml-2 tabular">{p.count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* History Timeline */}
      <SectionTitle>History</SectionTitle>
      {timeline.length === 0 ? (
        <Card>
          <p className="text-sm text-ink-3">No events logged yet.</p>
        </Card>
      ) : (
        <div className="grid gap-2">
          {timeline.slice(0, 40).map((ev) => {
            const d = new Date(ev.at)
            const dateStr = `${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            if (ev.kind === 'checkin') {
              return (
                <Card key={ev.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="good">Check-in</Badge>
                      {ev.pledged && <Badge>Pledged</Badge>}
                    </div>
                    <div className="text-xs text-ink-3 mt-1">{ev.day} · Mood {ev.mood}/5 · {copy.urgeTitle} {ev.urge}/2</div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete check-in"
                    onClick={() => deleteRecoveryEvent(ev.id)}
                    className="text-xs text-ink-3 hover:text-ink"
                  >
                    Remove
                  </button>
                </Card>
              )
            }
            const isSlip = ev.kind === 'slip'
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => openEdit(ev)}
                className="w-full text-left rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={isSlip ? 'warn' : 'accent'}>{isSlip ? copy.slipTitle : `${copy.urgeTitle} beaten`}</Badge>
                    {!isSlip && <Badge>Strength {ev.intensity}/5</Badge>}
                    {!isSlip && ev.sos && <Badge>SOS</Badge>}
                    {ev.place && <Badge>{ev.place}</Badge>}
                  </div>
                  <span className="text-xs text-ink-3 shrink-0">{dateStr}</span>
                </div>
                {ev.triggers.length > 0 && (
                  <div className="text-xs text-ink-2 mt-2">{ev.triggers.map((t) => triggerLabel(t, discreet)).join(' · ')}</div>
                )}
                {isSlip && ev.lesson && (
                  <div className="text-xs text-good mt-1.5">Next time: {ev.lesson}</div>
                )}
                {ev.note && <div className="text-xs text-ink-3 mt-1">{ev.note}</div>}
              </button>
            )
          })}
        </div>
      )}

      {/* Edit / Delete event sheet */}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.kind === 'slip' ? `Edit ${copy.slipNoun}` : `Edit ${copy.urgeNoun}`}>
        {editing && (
          <>
            <div>
              <div className="text-xs text-ink-3 mb-2">Triggers</div>
              <div className="flex flex-wrap gap-1.5">
                {TRIGGERS.map((t) => {
                  const on = editTriggers.includes(t)
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditTriggers((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}
                      className={cx(
                        'rounded-full px-3 py-1 text-xs border',
                        on ? 'bg-surface-2 border-accent/60 text-ink' : 'border-line bg-surface text-ink-3',
                      )}
                    >
                      {triggerLabel(t, discreet)}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="mt-4">
              <div className="text-xs text-ink-3 mb-2">Place</div>
              <div className="flex flex-wrap gap-1.5">
                {PLACES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setEditPlace(editPlace === p ? undefined : p)}
                    className={cx(
                      'rounded-full px-3 py-1 text-xs border',
                      editPlace === p ? 'bg-surface-2 border-accent/60 text-ink' : 'border-line bg-surface text-ink-3',
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            {editing.kind === 'slip' && (
              <label className="block mt-4">
                <span className="text-xs text-ink-3">Next time I will…</span>
                <input
                  value={editLesson}
                  onChange={(e) => setEditLesson(e.target.value)}
                  className="mt-1 w-full h-11 rounded-2xl border border-line bg-surface px-4 text-sm text-ink"
                />
              </label>
            )}
            <textarea
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              rows={2}
              placeholder="Note"
              className="mt-3 w-full rounded-2xl border border-line bg-surface p-3 text-sm text-ink"
            />
            <div className="grid gap-2 mt-5">
              <Button
                onClick={() => {
                  updateRecoveryEvent(editing.id, {
                    triggers: editTriggers,
                    place: editPlace,
                    note: editNote.trim() || undefined,
                    ...(editing.kind === 'slip' ? { lesson: editLesson.trim() || undefined } : {}),
                  })
                  setEditing(null)
                }}
              >
                Save changes
              </Button>
              {confirmDelete ? (
                <Button
                  variant="danger"
                  onClick={() => {
                    deleteRecoveryEvent(editing.id)
                    setEditing(null)
                  }}
                >
                  Confirm delete
                </Button>
              ) : (
                <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                  Delete entry
                </Button>
              )}
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </>
  )
}
