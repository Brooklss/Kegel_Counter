import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Icon, IconButton, Page, PageHeader, Segmented } from '@/components/ui'
import { lockNow, useLocked, useRecovery } from '@/data/recovery'
import { useAppState } from '@/data/store'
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

      {tab === 'learn' && <LearnTab discreet={discreet} />}

      <LogUrgeSheet open={urgeOpen} discreet={discreet} onClose={() => setUrgeOpen(false)} />
      <LogSlipSheet open={slipOpen} discreet={discreet} onClose={() => setSlipOpen(false)} />
    </Page>
  )
}
