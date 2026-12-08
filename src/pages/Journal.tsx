import { useMemo, useState } from 'react'
import { ChartCard } from '@/components/charts/ChartCard'
import { BarSeries, MultiLine } from '@/components/charts/Charts'
import { Button, Card, Icon, Page, PageHeader, SectionTitle, Slider } from '@/components/ui'
import { saveSymptoms, updateSettings } from '@/data/actions'
import { useAppState } from '@/data/store'
import { dayKey, parseDay, symptomInsights, weeklySeries } from '@/domain/stats'

const shortDate = (k: string) => parseDay(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

export default function JournalPage() {
  const state = useAppState()
  const today = dayKey(new Date())
  const [date, setDate] = useState(today)
  const existing = state.symptoms.find((s) => s.date === date)
  const custom = state.settings.customMetric
  const [draft, setDraft] = useState(() => ({ leaks: existing?.leaks ?? 0, urgency: existing?.urgency ?? 0, confidence: existing?.confidence ?? 5, custom: existing?.custom ?? 0, note: existing?.note ?? '' }))
  const [saved, setSaved] = useState(false)
  const [naming, setNaming] = useState(false)
  const [metricName, setMetricName] = useState(custom)

  const pickDate = (d: string) => {
    setDate(d)
    const e = state.symptoms.find((s) => s.date === d)
    setDraft({ leaks: e?.leaks ?? 0, urgency: e?.urgency ?? 0, confidence: e?.confidence ?? 5, custom: e?.custom ?? 0, note: e?.note ?? '' })
    setSaved(false)
  }

  const weeks = useMemo(() => weeklySeries(state.sessions, state.symptoms, new Date(), 12), [state.sessions, state.symptoms])
  const insights = symptomInsights(weeks)
  const hasSymptoms = weeks.some((w) => w.leaks != null)
  const chartRows = weeks.map((w) => ({
    week: w.week,
    leaks: w.leaks == null ? null : Math.round(w.leaks * 10) / 10,
    urgency: w.urgency == null ? null : Math.round(w.urgency * 10) / 10,
    confidence: w.confidence == null ? null : Math.round(w.confidence * 10) / 10,
    custom: w.custom == null ? null : Math.round(w.custom * 10) / 10,
    tension: Math.round(w.tensionMinutes * 10) / 10,
  }))
  const series = [
    { key: 'leaks', label: 'Leaks', color: 'var(--chart-1)' },
    { key: 'urgency', label: 'Urgency', color: 'var(--chart-2)' },
    { key: 'confidence', label: 'Confidence', color: 'var(--chart-3)' },
  ]

  return (
    <Page wide>
      <PageHeader title="Journal" subtitle="A daily check-in. Symptoms beside training is where the real story is." />

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">{date === today ? 'Today' : parseDay(date).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <label className="text-sm text-ink-3 flex items-center gap-2">
            <span className="sr-only">Date</span>
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && pickDate(e.target.value)}
              className="bg-surface-2 border border-line rounded-xl h-9 px-2 text-ink"
            />
          </label>
        </div>
        <div className="mt-3 grid gap-1">
          <Slider label="Leaks" value={draft.leaks} onChange={(v) => setDraft({ ...draft, leaks: v })} hint={['None', 'A lot']} />
          <Slider label="Urgency" value={draft.urgency} onChange={(v) => setDraft({ ...draft, urgency: v })} hint={['Calm', 'Constant']} />
          <Slider label="Confidence" value={draft.confidence} onChange={(v) => setDraft({ ...draft, confidence: v })} hint={['Low', 'High']} />
          {custom ? (
            <Slider label={custom} value={draft.custom} onChange={(v) => setDraft({ ...draft, custom: v })} hint={['0', '10']} />
          ) : naming ? (
            <div className="flex gap-2 py-2">
              <input
                autoFocus
                value={metricName}
                onChange={(e) => setMetricName(e.target.value)}
                placeholder="e.g. Pelvic pain, Sleep, Energy"
                aria-label="Custom metric name"
                className="flex-1 bg-surface-2 border border-line rounded-xl h-10 px-3 text-ink placeholder:text-ink-3"
              />
              <Button size="sm" className="h-10" disabled={!metricName.trim()} onClick={() => updateSettings({ customMetric: metricName.trim().slice(0, 24) })}>
                Add
              </Button>
            </div>
          ) : (
            <button type="button" onClick={() => setNaming(true)} className="text-sm text-ink-3 hover:text-ink-2 self-start py-2 flex items-center gap-1">
              <Icon name="plus" size={16} /> Track something else
            </button>
          )}
        </div>
        <label className="block mt-2">
          <span className="sr-only">Note</span>
          <textarea
            rows={2}
            value={draft.note}
            onChange={(e) => setDraft({ ...draft, note: e.target.value })}
            placeholder="Anything notable? (optional)"
            className="w-full rounded-2xl border border-line bg-surface-2 p-3 text-ink placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
        <Button
          block
          className="mt-3"
          onClick={() => {
            saveSymptoms({ date, leaks: draft.leaks, urgency: draft.urgency, confidence: draft.confidence, custom: custom ? draft.custom : undefined, note: draft.note.trim() || undefined })
            setSaved(true)
          }}
        >
          {saved ? (
            <>
              <Icon name="check" size={18} /> Saved
            </>
          ) : existing ? (
            'Update entry'
          ) : (
            'Save entry'
          )}
        </Button>
      </Card>

      <SectionTitle>Insights</SectionTitle>
      {insights.length ? (
        <div className="grid gap-3">
          {insights.map((i) => (
            <Card key={i.title} className="flex gap-3">
              <Icon name="sparkle" className="text-accent shrink-0" />
              <div>
                <div className="font-medium">{i.title}</div>
                <p className="text-sm text-ink-2 mt-0.5">{i.body}</p>
                {i.r != null && <p className="text-xs text-ink-3 mt-1">Correlation r = {i.r.toFixed(2)} over the last 12 weeks. Correlation isn't proof of cause.</p>}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="text-sm text-ink-2">Log your symptoms for a few weeks alongside training and we'll show how they relate.</Card>
      )}

      <SectionTitle>Symptoms vs training</SectionTitle>
      <div className="grid gap-3">
        <ChartCard
          title="Symptom scores"
          subtitle="Weekly average, 0–10"
          legend={series.map((s) => ({ label: s.label, color: s.color }))}
          rows={hasSymptoms ? chartRows : []}
          empty="No journal entries yet."
          columns={[
            { key: 'week', label: 'Week of', format: (v) => shortDate(String(v)) },
            { key: 'leaks', label: 'Leaks' },
            { key: 'urgency', label: 'Urgency' },
            { key: 'confidence', label: 'Confidence' },
            ...(custom ? [{ key: 'custom' as const, label: custom }] : []),
          ]}
        >
          <MultiLine data={chartRows} x="week" series={series} xFormat={shortDate} labelFormat={(k) => `Week of ${shortDate(k)}`} yDomain={[0, 10]} />
        </ChartCard>
        <ChartCard
          title="Training volume"
          subtitle="Minutes under tension per week, same weeks as above"
          rows={chartRows.some((r) => r.tension) ? chartRows : []}
          columns={[
            { key: 'week', label: 'Week of', format: (v) => shortDate(String(v)) },
            { key: 'tension', label: 'Minutes' },
          ]}
        >
          <BarSeries data={chartRows} x="week" y="tension" unit="min" xFormat={shortDate} labelFormat={(k) => `Week of ${shortDate(k)}`} height={130} />
        </ChartCard>
      </div>
    </Page>
  )
}
