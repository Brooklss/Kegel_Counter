import { useRef, useState } from 'react'
import { Badge, Button, Card, Icon, SectionTitle, Sheet } from '@/components/ui'
import { deleteStory, saveStory, toggleStoryFavorite } from '@/data/practice'
import {
  generateImaginationPrompt,
  SENSUAL_SCENES,
  type SavedStory,
  type SensualScene,
} from '@/domain/practice'
import { cx } from '@/lib/cx'

type Filter = 'all' | 'saved' | SensualScene['mood']

const FILTERS: Filter[] = ['all', 'saved', 'Slow & warm', 'Morning', 'Playful', 'Quiet closeness']

export function StoryLibrary({
  stories,
  discreet,
  compact = false,
}: {
  stories: SavedStory[]
  discreet: boolean
  compact?: boolean
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [largeText, setLargeText] = useState(false)
  const [revealInDiscreet, setRevealInDiscreet] = useState(false)
  const [promptSeed, setPromptSeed] = useState(() => Date.now())
  const [readingBuiltIn, setReadingBuiltIn] = useState<SensualScene | null>(null)
  const [readingCustom, setReadingCustom] = useState<SavedStory | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editId, setEditId] = useState<string | undefined>()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [mood, setMood] = useState('Slow & warm')
  const fileRef = useRef<HTMLInputElement>(null)

  if (discreet && !revealInDiscreet) {
    return (
      <Card className="p-5 text-center">
        <Icon name="book" size={28} className="mx-auto text-ink-3" />
        <h3 className="font-medium mt-3">Reading library hidden in Discreet mode</h3>
        <p className="text-xs text-ink-3 mt-1 max-w-sm mx-auto">
          Written stories and imagination prompts stay tucked away while Discreet mode is active.
        </p>
        <Button size="sm" variant="secondary" className="mt-4" onClick={() => setRevealInDiscreet(true)}>
          Show while I’m alone
        </Button>
      </Card>
    )
  }

  const openEditor = (s?: SavedStory) => {
    setEditId(s?.id)
    setTitle(s?.title ?? '')
    setBody(s?.body ?? '')
    setMood(s?.mood ?? 'Slow & warm')
    setEditorOpen(true)
  }

  const handleImportTxt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const cleanName = file.name.replace(/\.(txt|md)$/i, '').replace(/[-_]+/g, ' ')
    saveStory({ title: cleanName, body: text, mood: 'Custom' })
    setFilter('saved')
    e.target.value = ''
  }

  const builtInFiltered =
    filter === 'saved'
      ? []
      : filter === 'all'
        ? SENSUAL_SCENES
        : SENSUAL_SCENES.filter((s) => s.mood === filter)

  const customFiltered =
    filter === 'all' || filter === 'saved'
      ? [...stories].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
      : stories.filter((s) => s.mood === filter)

  const prompt = generateImaginationPrompt(promptSeed)

  return (
    <div className="grid gap-4">
      {/* Dynamic imagination prompt */}
      <Card tone="accent">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-3">Slow-burn imagination prompt</div>
            <p className={cx('text-ink mt-2 leading-relaxed', largeText ? 'text-base' : 'text-sm')}>{prompt}</p>
          </div>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={() => setPromptSeed((s) => s + 17)}>
            New idea
          </Button>
        </div>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cx(
                'h-8 px-3 rounded-full text-xs border transition-colors',
                filter === f ? 'bg-surface-2 border-accent/60 text-ink font-medium' : 'border-line bg-surface text-ink-3 hover:text-ink-2',
              )}
            >
              {f === 'all' ? 'All' : f === 'saved' ? `My stories (${stories.length})` : f}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLargeText((v) => !v)}
            className="h-8 px-2.5 rounded-xl border border-line text-xs text-ink-3 hover:text-ink"
          >
            {largeText ? 'Text: Large' : 'Text: Normal'}
          </button>
          {!compact && (
            <>
              <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                Import .txt
              </Button>
              <Button size="sm" onClick={() => openEditor()}>
                + Add story
              </Button>
              <input ref={fileRef} type="file" accept=".txt,.md,text/plain" className="hidden" onChange={handleImportTxt} />
            </>
          )}
        </div>
      </div>

      {/* Custom saved stories */}
      {customFiltered.length > 0 && (
        <div>
          <SectionTitle>My saved stories</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {customFiltered.map((s) => (
              <Card key={s.id} className="p-4 flex flex-col justify-between gap-3">
                <button type="button" onClick={() => setReadingCustom(s)} className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{s.title}</span>
                    {s.favorite && <Badge tone="accent">Favorite</Badge>}
                  </div>
                  <p className="text-xs text-ink-3 mt-1.5 line-clamp-3">{s.body}</p>
                </button>
                <div className="flex items-center justify-between pt-2 border-t border-line/60 text-xs">
                  <button type="button" onClick={() => toggleStoryFavorite(s.id)} className="text-ink-3 hover:text-accent">
                    {s.favorite ? 'Unstar' : 'Favorite'}
                  </button>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => openEditor(s)} className="text-ink-3 hover:text-ink">
                      Edit
                    </button>
                    <button type="button" onClick={() => deleteStory(s.id)} className="text-ink-3 hover:text-warn">
                      Delete
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {filter === 'saved' && customFiltered.length === 0 && (
        <Card className="p-6 text-center">
          <p className="text-sm text-ink-2">No saved stories yet.</p>
          <p className="text-xs text-ink-3 mt-1">Paste or write your own favorite slow-paced stories, or import `.txt` files to keep a private reading shelf on your device.</p>
          <div className="flex justify-center gap-2 mt-4">
            <Button size="sm" onClick={() => openEditor()}>
              Write / paste story
            </Button>
            <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
              Import .txt
            </Button>
          </div>
        </Card>
      )}

      {/* Built-in slow-burn scenes */}
      {builtInFiltered.length > 0 && (
        <div>
          {!compact && <SectionTitle>Slow-burn sensual reads</SectionTitle>}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {builtInFiltered.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setReadingBuiltIn(sc)}
                className="text-left rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm">{sc.title}</span>
                  <Badge>{sc.mood}</Badge>
                </div>
                <p className="text-xs text-ink-3 mt-2 line-clamp-2">{sc.paragraphs[0]}</p>
                <div className="text-[0.7rem] text-accent mt-2.5">Read · ~{sc.readMinutes} min</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Built-in Reader Sheet */}
      <Sheet open={!!readingBuiltIn} onClose={() => setReadingBuiltIn(null)} title={readingBuiltIn?.title ?? ''}>
        {readingBuiltIn && (
          <>
            <div className="flex items-center justify-between mb-4">
              <Badge>{readingBuiltIn.mood}</Badge>
              <button type="button" onClick={() => setLargeText((v) => !v)} className="text-xs text-accent">
                {largeText ? 'Smaller text' : 'Larger text'}
              </button>
            </div>
            <div className={cx('grid gap-4 text-ink-2 leading-relaxed', largeText ? 'text-base sm:text-lg' : 'text-sm sm:text-[0.95rem]')}>
              {readingBuiltIn.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="flex gap-2 mt-6">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  const idx = SENSUAL_SCENES.findIndex((x) => x.id === readingBuiltIn.id)
                  setReadingBuiltIn(SENSUAL_SCENES[(idx + 1) % SENSUAL_SCENES.length])
                }}
              >
                Next story
              </Button>
              <Button className="flex-1" onClick={() => setReadingBuiltIn(null)}>
                Done
              </Button>
            </div>
          </>
        )}
      </Sheet>

      {/* Custom Reader Sheet */}
      <Sheet open={!!readingCustom} onClose={() => setReadingCustom(null)} title={readingCustom?.title ?? ''}>
        {readingCustom && (
          <>
            <div className="flex items-center justify-between mb-4">
              {readingCustom.mood ? <Badge>{readingCustom.mood}</Badge> : <span />}
              <button type="button" onClick={() => setLargeText((v) => !v)} className="text-xs text-accent">
                {largeText ? 'Smaller text' : 'Larger text'}
              </button>
            </div>
            <div className={cx('whitespace-pre-line text-ink-2 leading-relaxed', largeText ? 'text-base sm:text-lg' : 'text-sm sm:text-[0.95rem]')}>
              {readingCustom.body}
            </div>
            <Button block className="mt-6" onClick={() => setReadingCustom(null)}>
              Done
            </Button>
          </>
        )}
      </Sheet>

      {/* Story Editor Sheet */}
      <Sheet open={editorOpen} onClose={() => setEditorOpen(false)} title={editId ? 'Edit story' : 'Add your own story'}>
        <div className="grid gap-3">
          <label className="block">
            <span className="text-xs text-ink-3">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give it a title..."
              className="mt-1 w-full h-11 rounded-2xl border border-line bg-surface-2 px-4 text-sm text-ink"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-3">Mood tag</span>
            <input
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="e.g. Slow & warm"
              className="mt-1 w-full h-10 rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-3">Story text (stored privately in your account)</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              placeholder="Paste or write your story here..."
              className="mt-1 w-full rounded-2xl border border-line bg-surface-2 p-3.5 text-sm text-ink placeholder:text-ink-3"
            />
          </label>
          <div className="grid gap-2 mt-2">
            <Button
              disabled={!body.trim()}
              onClick={() => {
                saveStory({ id: editId, title, body, mood: mood.trim() || undefined })
                setEditorOpen(false)
                setFilter('saved')
              }}
            >
              Save story
            </Button>
            <Button variant="secondary" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
