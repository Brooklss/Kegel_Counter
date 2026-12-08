import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Card, Icon, IconButton, Page, PageHeader, SectionTitle, Slider, Toggle } from '@/components/ui'
import { TRAINING } from '@/config/training'
import { saveCustomProgram, switchProgram } from '@/data/actions'
import { uid, useAppState } from '@/data/store'
import { maxLevel, VARIABLE_LABEL, withinCaps } from '@/domain/engine'
import { EXERCISE_BY_ID, EXERCISES } from '@/domain/exercises'
import { hasRelaxation, PROGRAM_BY_ID } from '@/domain/programs'
import { compileWorkout } from '@/domain/timeline'
import type { ExerciseId, ProgramBlock, ProgramDef, ProgressionVar, TrainingParams } from '@/domain/types'
import { cx } from '@/lib/cx'

const PARAMS: Array<{ key: ProgressionVar; min: number; max: number; step: number; fmt?: (v: number) => string }> = [
  { key: 'holdSeconds', ...TRAINING.caps.holdSeconds, step: 1, fmt: (v) => `${v}s` },
  { key: 'restRatio', ...TRAINING.caps.restRatio, step: 0.25, fmt: (v) => `${v}× hold` },
  { key: 'reps', ...TRAINING.caps.reps, step: 1 },
  { key: 'sets', ...TRAINING.caps.sets, step: 1 },
  { key: 'flicks', ...TRAINING.caps.flicks, step: 1 },
  { key: 'elevatorLevels', ...TRAINING.caps.elevatorLevels, step: 1 },
  { key: 'ladderSeconds', ...TRAINING.caps.ladderSeconds, step: 1, fmt: (v) => `${v}s` },
  { key: 'relaxReps', ...TRAINING.caps.relaxReps, step: 1 },
  { key: 'sessionsPerDay', ...TRAINING.caps.sessionsPerDay, step: 1 },
]


const ARROW = 'grid place-items-center size-7 rounded-lg text-ink-2 hover:text-ink hover:bg-surface-2 disabled:opacity-30 disabled:pointer-events-none'
const STEP = 'size-9 rounded-xl border border-line grid place-items-center text-base text-ink-2 hover:bg-surface-2 active:scale-95'
export default function ProgramBuilderPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const state = useAppState()
  const existing = id ? state.customPrograms.find((p) => p.id === id) : undefined
  const seed = existing ?? PROGRAM_BY_ID.beginner

  const [name, setName] = useState(existing?.name ?? 'My routine')
  const [blocks, setBlocks] = useState<ProgramBlock[]>(seed.blocks.map((b) => ({ ...b })))
  const [base, setBase] = useState<TrainingParams>({ ...seed.base })
  const [progression, setProgression] = useState<ProgressionVar[]>([...seed.progression])
  const [adding, setAdding] = useState(false)

  const draft: ProgramDef = {
    id: existing?.id ?? 'draft',
    name: name.trim() || 'My routine',
    tagline: 'Custom',
    description: `${blocks.length} exercises you chose.`,
    base,
    progression,
    blocks,
    custom: true,
  }
  const workout = compileWorkout(draft, base)
  const ok = withinCaps(draft, base)
  const relax = hasRelaxation(draft)
  const levels = ok && progression.length ? maxLevel(draft) + 1 : 1

  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    setBlocks(next)
  }

  const save = (activate: boolean) => {
    const saved = saveCustomProgram({ ...draft, id: existing?.id ?? uid() })
    if (activate) switchProgram(saved.id, 0)
    navigate('/programs')
  }

  return (
    <Page size="narrow">
      <PageHeader back title={existing ? 'Edit routine' : 'Build a routine'} subtitle="Pick exercises, set where you start, and choose what progresses." />

      <label className="block">
        <span className="text-sm text-ink-3">Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 40))}
          className="mt-1 w-full bg-surface border border-line rounded-2xl h-12 px-4 text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </label>

      <SectionTitle action={<span className="text-xs text-ink-3 tabular">≈ {Math.round(workout.totalSeconds / 60)} min</span>}>Exercises</SectionTitle>
      <div className="grid gap-2">
        {blocks.map((b, i) => {
          const compiled = workout.blocks[i]
          const customReps = typeof b.reps === 'number' ? b.reps : undefined
          const customSets = typeof b.sets === 'number' ? b.sets : undefined
          const updateBlock = (patch: Partial<ProgramBlock>) => setBlocks(blocks.map((x, j) => (j === i ? { ...x, ...patch } : x)))
          return (
            <Card key={i} className="p-3">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button type="button" aria-label="Move up" title="Move up" className={ARROW} onClick={() => move(i, -1)} disabled={i === 0}>
                    <Icon name="chevronLeft" size={16} className="rotate-90" />
                  </button>
                  <button type="button" aria-label="Move down" title="Move down" className={ARROW} onClick={() => move(i, 1)} disabled={i === blocks.length - 1}>
                    <Icon name="chevronRight" size={16} className="rotate-90" />
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{EXERCISE_BY_ID[b.exercise].name}</div>
                  <div className="text-xs text-ink-3">
                    {compiled ? `${compiled.sets > 1 ? `${compiled.sets} × ` : ''}${compiled.repsPerSet} reps` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  aria-pressed={!!b.intensityScale}
                  onClick={() => updateBlock({ intensityScale: b.intensityScale ? undefined : 0.6 })}
                  className={cx('h-8 px-3 rounded-full text-xs border', b.intensityScale ? 'border-accent/50 bg-surface-2 text-ink' : 'border-line text-ink-3')}
                >
                  Gentle
                </button>
                <IconButton label={`Remove ${EXERCISE_BY_ID[b.exercise].name}`} onClick={() => setBlocks(blocks.filter((_, j) => j !== i))} className="size-9">
                  <Icon name="close" size={18} />
                </IconButton>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 pt-3 border-t border-line/60 text-sm text-ink-3">
                <div className="flex items-center gap-1.5">
                  <span>Sets:</span>
                  <button
                    type="button"
                    aria-label={`Decrease sets for ${EXERCISE_BY_ID[b.exercise].name}`}
                    onClick={() => updateBlock({ sets: Math.max(1, (customSets ?? compiled?.sets ?? 1) - 1) })}
                    className={STEP}
                  >
                    -
                  </button>
                  <span className="tabular text-sm text-ink w-6 text-center">{customSets ?? compiled?.sets ?? 1}</span>
                  <button
                    type="button"
                    aria-label={`Increase sets for ${EXERCISE_BY_ID[b.exercise].name}`}
                    onClick={() => updateBlock({ sets: Math.min(3, (customSets ?? compiled?.sets ?? 1) + 1) })}
                    className={STEP}
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span>Reps:</span>
                  <button
                    type="button"
                    aria-label={`Decrease reps for ${EXERCISE_BY_ID[b.exercise].name}`}
                    onClick={() => updateBlock({ reps: Math.max(1, (customReps ?? compiled?.repsPerSet ?? 1) - 1) })}
                    className={STEP}
                  >
                    -
                  </button>
                  <span className="tabular text-sm text-ink w-6 text-center">{customReps ?? compiled?.repsPerSet ?? 1}</span>
                  <button
                    type="button"
                    aria-label={`Increase reps for ${EXERCISE_BY_ID[b.exercise].name}`}
                    onClick={() => updateBlock({ reps: Math.min(20, (customReps ?? compiled?.repsPerSet ?? 1) + 1) })}
                    className={STEP}
                  >
                    +
                  </button>
                </div>
                {(customReps != null || customSets != null) && (
                  <button type="button" onClick={() => updateBlock({ reps: undefined, sets: undefined })} className="text-accent ml-auto h-9 px-2">
                    Auto
                  </button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
      {adding ? (
        <Card className="mt-2 p-2 grid gap-1">
          {EXERCISES.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => {
                setBlocks([...blocks, { exercise: e.id as ExerciseId }])
                setAdding(false)
              }}
              className="text-left rounded-xl px-3 py-2 hover:bg-surface-2"
            >
              <span className="block text-sm font-medium">{e.name}</span>
              <span className="block text-xs text-ink-3">{e.summary}</span>
            </button>
          ))}
        </Card>
      ) : (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Add exercise
        </Button>
      )}
      {!relax && <p className="text-sm text-warn mt-2">Reverse Kegels will be added at the end. Every routine needs relaxation work to keep the floor from getting tight.</p>}

      <SectionTitle>Starting point</SectionTitle>
      <Card className="py-2">
        {PARAMS.map((p) => (
          <Slider
            key={p.key}
            label={VARIABLE_LABEL[p.key]}
            value={base[p.key]}
            min={p.min}
            max={p.max}
            step={p.step}
            format={p.fmt}
            onChange={(v) => setBase({ ...base, [p.key]: v })}
          />
        ))}
        {!ok && <p className="text-sm text-warn py-2">That's more than the daily safety limits allow. Lower the reps, sets or sessions per day.</p>}
      </Card>

      <SectionTitle action={<span className="text-xs text-ink-3">{levels} levels</span>}>What progresses</SectionTitle>
      <Card className="divide-y divide-line py-1">
        {PARAMS.map((p) => (
          <Toggle
            key={p.key}
            label={VARIABLE_LABEL[p.key]}
            checked={progression.includes(p.key)}
            onChange={(on) => setProgression(on ? [...progression, p.key] : progression.filter((x) => x !== p.key))}
          />
        ))}
      </Card>

      <div className="grid gap-2.5 mt-6">
        <Button size="lg" disabled={!ok || blocks.length === 0} onClick={() => save(true)}>
          Save and use this routine
        </Button>
        <Button variant="secondary" disabled={!ok || blocks.length === 0} onClick={() => save(false)}>
          Save
        </Button>
      </div>
    </Page>
  )
}
