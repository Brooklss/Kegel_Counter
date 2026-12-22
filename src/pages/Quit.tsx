import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Confetti } from '@/components/game/GameUI'
import { Button, Card, Icon, IconButton, Page, PageHeader, Segmented } from '@/components/ui'
import { lockNow, useLocked, useRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
import { urges } from '@/domain/recovery'
import { quitCopy } from './quit/labels'
import { LearnTab } from './quit/LearnTab'
import { LockScreen } from './quit/LockScreen'
import { LogInsightsTab } from './quit/LogInsightsTab'
import { LogSlipSheet, LogUrgeSheet } from './quit/LogSheets'
import { PlanTab } from './quit/PlanTab'
import { QuitSetup } from './quit/QuitSetup'
import { TrackerTab } from './quit/TrackerTab'

type Tab = 'tracker' | 'insights' | 'plan' | 'learn'
const TABS: Tab[] = ['tracker', 'insights', 'plan', 'learn']

export default function QuitPage() {
  const state = useAppState()
  const recovery = useRecovery()
  const locked = useLocked()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const discreet = state.settings.discreet
  const copy = quitCopy(discreet)

  const paramTab = params.get('tab') as Tab | null
  const tab: Tab = paramTab && TABS.includes(paramTab) ? paramTab : 'tracker'
  const setTab = (t: Tab) => setParams(t === 'tracker' ? {} : { tab: t }, { replace: true })

  const [urgeOpen, setUrgeOpen] = useState(false)
  const [slipOpen, setSlipOpen] = useState(false)
  const location = useLocation()
  const [won, setWon] = useState(() => !!(location.state as { won?: boolean } | null)?.won)
  const beaten = urges(recovery).length
  // The browser keeps history state across reloads: clear it so the win shows once.
  useEffect(() => {
    if (location.state) navigate(location.pathname + location.search, { replace: true, state: null })
  }, [location, navigate])

  if (locked) return <LockScreen discreet={discreet} />
  if (!recovery.enabled) return <QuitSetup discreet={discreet} />

  return (
    <Page size="wide">
      <PageHeader
        title={copy.title}
        subtitle={copy.subtitle}
        action={
          <div className="flex items-center gap-1.5">
            {state.recoveryLock && (
              <IconButton label="Lock section" onClick={lockNow}>
                <Icon name="lock" size={18} />
              </IconButton>
            )}
            <Button size="sm" onClick={() => navigate('/quit/sos')}>
              <Icon name="shield" size={16} /> {copy.sosShort}
            </Button>
          </div>
        }
      />

      {won && (
        <>
          <Confetti />
          <Card tone="accent" className="mb-5 flex items-center gap-3.5" role="status">
            <span className="size-11 rounded-full bg-accent-gradient text-on-accent grid place-items-center shrink-0">
              <Icon name="trophy" size={20} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-medium">You won that one.</p>
              <p className="text-sm text-ink-2">
                {beaten === 1 ? 'Your first one. The next will be easier to face.' : `${beaten} ${copy.urgesPlural} so far.`}
              </p>
            </div>
            <IconButton
              label="Dismiss"
              onClick={() => setWon(false)}
            >
              <Icon name="close" size={18} />
            </IconButton>
          </Card>
        </>
      )}

      <Segmented
        label="Sections"
        value={tab}
        onChange={setTab}
        className="mb-5 max-w-md"
        options={[
          { value: 'tracker', label: 'Tracker' },
          { value: 'insights', label: 'Log' },
          { value: 'plan', label: 'Plan' },
          { value: 'learn', label: 'Learn' },
        ]}
      />

      {tab === 'tracker' && (
        <TrackerTab
          recovery={recovery}
          discreet={discreet}
          onOpenUrge={() => setUrgeOpen(true)}
          onOpenSlip={() => setSlipOpen(true)}
          onGoPlan={() => setTab('plan')}
        />
      )}

      {tab === 'insights' && (
        <LogInsightsTab
          recovery={recovery}
          discreet={discreet}
          onOpenUrge={() => setUrgeOpen(true)}
          onOpenSlip={() => setSlipOpen(true)}
        />
      )}

      {tab === 'plan' && <PlanTab recovery={recovery} discreet={discreet} hasPin={!!state.recoveryLock} />}

      {tab === 'learn' && <LearnTab discreet={discreet} goal={recovery.goal} />}

      <LogUrgeSheet open={urgeOpen} discreet={discreet} onClose={() => setUrgeOpen(false)} onSaved={() => setWon(true)} />
      <LogSlipSheet open={slipOpen} discreet={discreet} onClose={() => setSlipOpen(false)} />
    </Page>
  )
}
