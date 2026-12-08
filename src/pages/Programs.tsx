import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card, Icon, IconButton, Page, PageHeader, SectionTitle, Sheet } from '@/components/ui'
import { allPrograms, currentPlan, deleteCustomProgram, setLevel, switchProgram } from '@/data/actions'
import { useAppState } from '@/data/store'
import { formatVariable, levelAssessment, maxLevel, RATING_LABEL, startingLevel, VARIABLE_LABEL } from '@/domain/engine'
import { EXERCISES } from '@/domain/exercises'
import { compileWorkout } from '@/domain/timeline'
import type { ProgramDef, ProgressionVar } from '@/domain/types'
import { cx } from '@/lib/cx'

const SHOWN: ProgressionVar[] = ['holdSeconds', 'restRatio', 'reps', 'sets', 'flicks', 'elevatorLevels', 'ladderSeconds', 'relaxReps', 'sessionsPerDay']

export default function ProgramsPage() {
  const state = useAppState()
  const navigate = useNavigate()
  const plan = currentPlan(state)
  const top = maxLevel(plan.program)
  const assessment = levelAssessment(state.sessions, plan.program.id, plan.level)
  const [pending, setPending] = useState<ProgramDef | null>(null)
  const [openEx, setOpenEx] = useState<string | null>(null)
  const latestBaseline = [...state.baselines].sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0]

  return (
    <Page>
      <PageHeader title="Programs" subtitle="Every program progresses gently and always includes relaxation work." />

      <Card tone="accent">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-ink-3">Current program</div>
            <h2 className="font-display text-2xl mt-1">{plan.program.name}</h2>
            <p className="text-sm text-ink-2 mt-1">{plan.program.description}</p>
          </div>
          {plan.recovery ? <Badge tone="warn">Recovery</Badge> : plan.deload && <Badge tone="warn">Deload</Badge>}
        </div>
        <div className="flex items-center justify-between mt-5">
          <div>
            <div className="text-xs text-ink-3">Level</div>
            <div className="font-display text-3xl tabular">
              {plan.level + 1}
              <span className="text-base text-ink-3 font-sans"> / {top + 1}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <IconButton label="Level down" onClick={() => setLevel(plan.level - 1)} disabled={plan.level <= 0} className="bg-surface border border-line disabled:opacity-30">
              <Icon name="minus" />
            </IconButton>
            <IconButton label="Level up" onClick={() => setLevel(plan.level + 1)} disabled={plan.level >= top} className="bg-surface border border-line disabled:opacity-30">
              <Icon name="plus" />
            </IconButton>
          </div>
        </div>
        <p className="text-xs text-ink-3 mt-2">
          {state.settings.autoProgress
            ? 'Progressive overload: Easy or Normal steps up, Hard repeats this level, Too hard/discomfort steps back.'
            : 'Automatic progression is off. Set your level here.'}
        </p>
        <div className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs text-ink-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{assessment.summary}</span>
            {assessment.count > 0 && (
              <span className="text-ink-3 tabular">
                {(['easy', 'right', 'hard', 'failed'] as const)
                  .filter((k) => assessment.counts[k] > 0)
                  .map((k) => `${assessment.counts[k]} ${RATING_LABEL[k]}`)
                  .join(' · ')}
              </span>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-line text-sm">
          {SHOWN.filter((v) => {
            if (plan.program.progression.includes(v)) return true
            const ids = new Set(plan.workout.blocks.map((b) => b.exerciseId))
            if (v === 'holdSeconds' || v === 'restRatio' || v === 'reps') return ids.has('slow-holds') || ids.has('pyramid')
            if (v === 'flicks') return ids.has('quick-flicks') || ids.has('pulses')
            if (v === 'elevatorLevels') return ids.has('elevator')
            if (v === 'ladderSeconds') return ids.has('endurance-ladder')
            if (v === 'relaxReps') return ids.has('reverse-kegel')
            return v === 'sets' || v === 'sessionsPerDay'
          }).map((v) => (
            <div key={v}>
              <dt className="text-xs text-ink-3">{VARIABLE_LABEL[v]}</dt>
              <dd className="tabular">{formatVariable(v, plan.params[v])}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <SectionTitle
        action={
          <Link to="/programs/new" className="text-sm text-accent flex items-center gap-1">
            <Icon name="plus" size={16} /> Build your own
          </Link>
        }
      >
        All programs
      </SectionTitle>
      <div className="grid gap-2.5 lg:grid-cols-2">
        {allPrograms(state).map((p) => {
          const active = p.id === state.program.programId
          const mins = Math.round(compileWorkout(p, p.base).totalSeconds / 60)
          return (
            <Card key={p.id} className={cx('flex items-center gap-4', active && 'ring-2 ring-accent border-transparent')}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{p.name}</span>
                  {p.custom && <Badge>Custom</Badge>}
                  {active && <Badge tone="accent">Current</Badge>}
                </div>
                <div className="text-sm text-ink-3 mt-0.5">
                  {p.tagline} · from {mins} min
                </div>
              </div>
              {p.custom && (
                <IconButton label={`Edit ${p.name}`} onClick={() => navigate(`/programs/${p.id}/edit`)}>
                  <Icon name="settings" size={18} />
                </IconButton>
              )}
              {!active && (
                <Button size="sm" variant="secondary" onClick={() => setPending(p)}>
                  Choose
                </Button>
              )}
            </Card>
          )
        })}
      </div>

      <SectionTitle>Exercise library</SectionTitle>
      <div className="grid gap-2 lg:grid-cols-2 lg:items-start">
        {EXERCISES.map((e) => (
          <Card key={e.id} className="p-0 overflow-hidden">
            <button
              type="button"
              aria-expanded={openEx === e.id}
              onClick={() => setOpenEx(openEx === e.id ? null : e.id)}
              className="w-full flex items-center gap-3 p-4 text-left"
            >
              <span className="flex-1">
                <span className="block font-medium">{e.name}</span>
                <span className="block text-sm text-ink-3">{e.summary}</span>
              </span>
              <Badge>{e.category}</Badge>
            </button>
            {openEx === e.id && (
              <ol className="px-4 pb-4 -mt-1 grid gap-1.5 text-sm text-ink-2 list-decimal list-inside">
                {e.howTo.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ol>
            )}
          </Card>
        ))}
      </div>

      <Sheet open={!!pending} onClose={() => setPending(null)} title={`Switch to ${pending?.name ?? ''}?`}>
        {pending && (
          <>
            <p className="text-ink-2">{pending.description}</p>
            <p className="text-sm text-ink-3 mt-3">Your history stays. The new program starts at a level matched to your latest baseline, or level 1.</p>
            <div className="grid gap-2.5 mt-6">
              <Button
                onClick={() => {
                  const L = latestBaseline ? startingLevel(pending, latestBaseline) : 0
                  switchProgram(pending.id, L)
                  setPending(null)
                }}
              >
                Switch program
              </Button>
              {pending.custom && (
                <Button
                  variant="danger"
                  onClick={() => {
                    deleteCustomProgram(pending.id)
                    setPending(null)
                  }}
                >
                  Delete this custom program
                </Button>
              )}
              <Button variant="secondary" onClick={() => setPending(null)}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </Page>
  )
}

