import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card, Icon, SectionTitle } from '@/components/ui'
import { HELP_RESOURCES, RECOVERY_LESSONS } from '@/domain/recovery'

export function LearnTab({ discreet }: { discreet: boolean }) {
  const navigate = useNavigate()
  const [openId, setOpenId] = useState<string | null>(RECOVERY_LESSONS[0].id)

  return (
    <>
      <Card tone="accent" className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div>
            <div className="font-medium">
              {discreet ? 'Pair habit breaks with daily sessions' : 'Combine this with Floor pelvic training'}
            </div>
            <p className="text-sm text-ink-2 mt-1">
              {discreet
                ? 'Guided breathing and physical sets help discharge restlessness when urges arise.'
                : 'Channel urge energy into a quick Kegel or Reverse Kegel relaxation session—lowering tension while building erection rigidity and stamina.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button size="sm" onClick={() => navigate('/play')}>
              <Icon name="play" size={16} /> Start session
            </Button>
            {!discreet && (
              <Button size="sm" variant="secondary" onClick={() => navigate('/practice')}>
                Start-Stop &amp; reading
              </Button>
            )}
          </div>
        </div>
      </Card>

      <SectionTitle>Science &amp; recovery lessons</SectionTitle>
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

      <SectionTitle>Professional help &amp; support</SectionTitle>
      <div className="grid gap-2.5">
        {HELP_RESOURCES.filter((r) => !discreet || !/sex|urologist/i.test(r.name)).map((r) => (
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
            <p className="text-xs text-ink-2 mt-1">{r.detail}</p>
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
