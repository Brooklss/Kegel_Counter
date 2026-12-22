import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card, Icon, SectionTitle } from '@/components/ui'
import { HELP_RESOURCES, RECOVERY_LESSONS, type QuitGoal } from '@/domain/recovery'

export function LearnTab({ discreet, goal }: { discreet: boolean; goal: QuitGoal }) {
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(RECOVERY_LESSONS[0].id)

  return (
    <>
      <Card tone="accent" className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div>
            <div className="font-medium">
              {discreet ? 'Use a session when you feel restless' : 'Use a Floor session when an urge hits'}
            </div>
            <p className="text-sm text-ink-2 mt-1">
              {discreet
                ? 'It keeps you busy for a few minutes and counts toward your daily goal.'
                : 'It keeps you busy for a few minutes while the urge fades, and it counts toward your daily goal.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button size="sm" onClick={() => navigate('/play')}>
              <Icon name="play" size={16} /> Start session
            </Button>
            {/* The start-stop page is masturbation practice, so it doesn't belong with the no-masturbation goal. */}
            {!discreet && goal === 'porn' && (
              <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
                Start-Stop &amp; reading
              </Button>
            )}
          </div>
        </div>
      </Card>

      <SectionTitle>Short lessons</SectionTitle>
      <div className="grid gap-2.5">
        {RECOVERY_LESSONS.map((l) => {
          const open = openId === l.id
          const title = discreet ? l.discreetTitle : l.title
          const summary = discreet ? l.discreetSummary : l.summary
          const points = discreet ? l.discreetPoints : l.points
          return (
            <Card key={l.id} className="p-0 overflow-hidden">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenId(open ? null : l.id)}
                className="w-full p-4 text-left flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{title}</span>
                    {!discreet && <Badge>{l.tag}</Badge>}
                  </div>
                  <p className="text-sm text-ink-3 mt-1">{summary}</p>
                </div>
                <Icon name={open ? 'chevronLeft' : 'chevronRight'} size={18} className={open ? 'text-ink-3 -rotate-90 shrink-0 mt-1' : 'text-ink-3 shrink-0 mt-1'} />
              </button>
              {open && (
                <ul className="px-4 pb-4 grid gap-2 text-sm text-ink-2 border-t border-line/60 pt-3">
                  {points.map((pt) => (
                    <li key={pt} className="flex gap-2">
                      <span className="text-accent" aria-hidden="true">
                        ·
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </div>

      <SectionTitle>Get help</SectionTitle>
      <div className="grid gap-2.5">
        {HELP_RESOURCES.map((r) => (
          <Card key={r.name} className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-medium text-sm">{r.name}</h3>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noreferrer" className="text-xs text-accent underline underline-offset-4">
                  {r.contact}
                </a>
              ) : (
                <span className="text-xs text-accent">{r.contact}</span>
              )}
            </div>
            <p className="text-sm text-ink-2 mt-1">{(discreet && r.discreetDetail) || r.detail}</p>
          </Card>
        ))}
        {!discreet && (
          <Card className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="font-medium text-sm">Doctor or physiotherapist report</div>
              <div className="text-xs text-ink-3 mt-0.5">Bring an 8-week summary of your pelvic training and discomfort notes.</div>
            </div>
            <Link to="/report/physio" className="text-xs text-accent underline underline-offset-4 shrink-0">
              Open report
            </Link>
          </Card>
        )}
      </div>
    </>
  )
}
