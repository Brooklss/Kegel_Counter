import { toPng } from 'html-to-image'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAppName } from '@/app/effects'
import { Button, Card, Icon, IconButton, Page, PageHeader, SectionTitle, Segmented } from '@/components/ui'
import { currentPlan, exportJson, getProgram } from '@/data/actions'
import { useAppState } from '@/data/store'
import { formatVariable, nextStep, VARIABLE_LABEL } from '@/domain/engine'
import { buildReport, sessionsCsv, symptomsCsv, type PeriodStats, type ReportKind } from '@/domain/report'
import { addDays } from '@/domain/stats'
import { downloadText, downloadUrl, fileDate } from '@/lib/download'

export default function ReportsPage() {
  const state = useAppState()
  const appName = useAppName()
  const [kind, setKind] = useState<ReportKind>('week')
  const [offset, setOffset] = useState(0)
  const [busy, setBusy] = useState(false)
  const card = useRef<HTMLDivElement>(null)

  const plan = currentPlan(state)
  const step = nextStep(getProgram(state.program.programId, state), plan.level)
  const nextGoal = step
    ? `Next level: ${VARIABLE_LABEL[step.variable].toLowerCase()} ${formatVariable(step.variable, step.from)} → ${formatVariable(step.variable, step.to)}. Aim for ${plan.params.sessionsPerDay} sessions a day.`
    : `You're at the top of ${plan.program.name}. Consider a more advanced program.`

  const now = new Date()
  const ref = kind === 'week' ? addDays(now, offset * 7) : new Date(now.getFullYear(), now.getMonth() + offset, 15)
  const report = buildReport(kind, ref, { sessions: state.sessions, symptoms: state.symptoms, nextGoal })

  const saveImage = async () => {
    if (!card.current) return
    setBusy(true)
    try {
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
      const url = await toPng(card.current, { pixelRatio: 2, backgroundColor: bg, cacheBust: true })
      downloadUrl(`${appName.toLowerCase()}-${kind}-report-${fileDate(report.period.start)}.png`, url)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page>
      <div className="no-print">
        <PageHeader back title="Reports" subtitle="Auto-generated summaries you can save or share." />
        <Segmented
          label="Report type"
          value={kind}
          onChange={(k) => {
            setKind(k)
            setOffset(0)
          }}
          options={[
            { value: 'week', label: 'Weekly' },
            { value: 'month', label: 'Monthly' },
          ]}
        />
        <div className="flex items-center justify-between mt-4 mb-2">
          <IconButton label="Previous period" onClick={() => setOffset(offset - 1)}>
            <Icon name="chevronLeft" />
          </IconButton>
          <span className="text-sm text-ink-2">{report.rangeLabel}</span>
          <IconButton label="Next period" onClick={() => setOffset(Math.min(0, offset + 1))} disabled={offset >= 0} className="disabled:opacity-30">
            <Icon name="chevronRight" />
          </IconButton>
        </div>
      </div>

      <div ref={card} className="print-sheet rounded-[var(--radius-card)] border border-line bg-bg-2 p-6 relative overflow-hidden">
        <div className="absolute -right-20 -top-20 size-64 rounded-full bg-accent-gradient opacity-20 blur-3xl no-print" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center justify-between text-xs text-ink-3 uppercase tracking-[0.16em]">
            <span>{report.title}</span>
            <span>{appName}</span>
          </div>
          <h2 className="font-display text-3xl mt-2">{report.rangeLabel}</h2>
          <div className="grid grid-cols-3 gap-4 mt-6">
            <Metric label="Sessions" value={report.stats.sessions} prev={report.previous.sessions} />
            <Metric label="Consistency" value={report.stats.consistency} prev={report.previous.consistency} unit="%" />
            <Metric label="Under tension" value={report.stats.tensionMinutes} prev={report.previous.tensionMinutes} unit="min" />
            <Metric label="Longest hold" value={report.stats.longestHold} prev={report.previous.longestHold} unit="s" />
            <Metric label="Quick flicks" value={report.stats.flicks} prev={report.previous.flicks} />
            <Metric label="Active days" value={report.stats.activeDays} prev={report.previous.activeDays} />
          </div>
          {(report.stats.leaks != null || report.stats.confidence != null) && <SymptomRow s={report.stats} p={report.previous} />}
          <div className="mt-6 grid gap-4">
            <Section title="What improved" items={report.improved} empty={report.stats.sessions ? 'Steady. Consistency is what counts.' : 'No sessions in this period.'} />
            {report.watch.length > 0 && <Section title="Keep an eye on" items={report.watch} />}
            <div>
              <h3 className="text-xs uppercase tracking-[0.14em] text-ink-3">Next goal</h3>
              <p className="mt-1.5 text-ink">{report.nextGoal}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="no-print grid grid-cols-2 gap-2.5 mt-4">
        <Button variant="secondary" onClick={saveImage} disabled={busy}>
          <Icon name="download" size={18} /> Image
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          <Icon name="file" size={18} /> PDF / print
        </Button>
      </div>

      <div className="no-print">
        <SectionTitle>For your physiotherapist</SectionTitle>
        <Link to="/report/physio" className="block">
          <Card className="flex items-center gap-4 hover:bg-surface-2 transition-colors">
            <Icon name="heart" className="text-accent shrink-0" />
            <div className="flex-1">
              <div className="font-medium">Printable clinical summary</div>
              <div className="text-sm text-ink-3">8 weeks of training, baseline tests, symptoms and discomfort notes.</div>
            </div>
            <Icon name="chevronRight" className="text-ink-3" />
          </Card>
        </Link>

        <SectionTitle>Your data</SectionTitle>
        <div className="grid grid-cols-3 gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => downloadText(`floor-sessions-${fileDate()}.csv`, sessionsCsv(state.sessions), 'text/csv')}>
            Sessions CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => downloadText(`floor-journal-${fileDate()}.csv`, symptomsCsv(state.symptoms, state.settings.customMetric), 'text/csv')}>
            Journal CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => downloadText(`floor-export-${fileDate()}.json`, exportJson(), 'application/json')}>
            All (JSON)
          </Button>
        </div>
      </div>
    </Page>
  )
}

function Metric({ label, value, prev, unit }: { label: string; value: number; prev: number; unit?: string }) {
  const d = Math.round((value - prev) * 10) / 10
  return (
    <div>
      <div className="text-xs text-ink-3">{label}</div>
      <div className="font-display text-2xl mt-0.5 tabular">
        {value}
        {unit && <span className="text-sm text-ink-3 font-sans ml-0.5">{unit}</span>}
      </div>
      {d !== 0 && (
        <div className="text-xs text-ink-3 tabular">
          {d > 0 ? '▲' : '▼'} {Math.abs(d)}
        </div>
      )}
    </div>
  )
}

function SymptomRow({ s, p }: { s: PeriodStats; p: PeriodStats }) {
  const item = (label: string, v: number | null, pv: number | null) =>
    v == null ? null : (
      <div>
        <div className="text-xs text-ink-3">{label}</div>
        <div className="tabular text-ink">
          {v.toFixed(1)}
          <span className="text-ink-3 text-xs">/10</span>
          {pv != null && <span className="text-xs text-ink-3 ml-1">(was {pv.toFixed(1)})</span>}
        </div>
      </div>
    )
  return (
    <div className="grid grid-cols-3 gap-4 mt-5 pt-5 border-t border-line">
      {item('Leaks', s.leaks, p.leaks)}
      {item('Urgency', s.urgency, p.urgency)}
      {item('Confidence', s.confidence, p.confidence)}
    </div>
  )
}

function Section({ title, items, empty }: { title: string; items: string[]; empty?: string }) {
  return (
    <div>
      <h3 className="text-xs uppercase tracking-[0.14em] text-ink-3">{title}</h3>
      {items.length ? (
        <ul className="mt-1.5 grid gap-1">
          {items.map((i) => (
            <li key={i} className="flex gap-2 text-ink">
              <span className="text-accent" aria-hidden="true">
                ·
              </span>
              {i}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-ink-2">{empty}</p>
      )}
    </div>
  )
}
