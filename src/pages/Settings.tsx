import { useRef, useState } from 'react'
import { useAuthUser } from '@/app/useAuthUser'
import { coach } from '@/audio/coach'
import { Disclaimer } from '@/components/Disclaimer'
import { Badge, Button, Card, Icon, IconButton, Page, PageHeader, SectionTitle, Sheet, Slider, Toggle } from '@/components/ui'
import { exportJson, importJson, updateSettings } from '@/data/actions'
import { useLocked, useRecovery } from '@/data/recovery'
import { DEFAULT_REMINDERS, store, uid, useAppState, type Reminder, type ThemeName } from '@/data/store'
import { signOutAndClear, syncError, syncNow, useSyncStatus } from '@/data/sync'
import { nextReminder, buildIcs } from '@/domain/reminders'
import { cx } from '@/lib/cx'
import { downloadText, fileDate } from '@/lib/download'
import { platform } from '@/platform'
import { Link } from 'react-router'
import { PinSheet } from './quit/LockScreen'
import { quitCopy } from './quit/labels'

const THEMES: Array<{ id: ThemeName; label: string; bg: string; a: string; b: string }> = [
  { id: 'dark', label: 'Dark calm', bg: '#0b1016', a: '#2dd4bf', b: '#8b5cf6' },
  { id: 'light', label: 'Light minimal', bg: '#f6f6f3', a: '#0d9488', b: '#7c3aed' },
  { id: 'warm', label: 'Warm', bg: '#f3ece3', a: '#c8603f', b: '#8e4f7e' },
]
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function SettingsPage() {
  const state = useAppState()
  const s = state.settings
  const { user } = useAuthUser()
  const sync = useSyncStatus()
  const [confirmReset, setConfirmReset] = useState(false)
  const [pinOpen, setPinOpen] = useState(false)
  const [pushMsg, setPushMsg] = useState<string | null>(null)
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const recovery = useRecovery()
  const locked = useLocked()
  const copy = quitCopy(s.discreet)

  const setReminder = (id: string, patch: Partial<Reminder>) => updateSettings({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const next = s.remindersEnabled ? nextReminder(s.reminders) : null

  const togglePush = async () => {
    if (s.pushEnabled) {
      await platform.notifications.unsubscribe()
      updateSettings({ pushEnabled: false })
      setPushMsg('Push reminders turned off on this device.')
      return
    }
    const sub = await platform.notifications.subscribe()
    if (!sub) {
      setPushMsg(platform.notifications.permission() === 'denied' ? 'Notifications are blocked. Allow them in your browser settings.' : 'Could not turn on notifications.')
      return
    }
    updateSettings({ pushEnabled: true })
    setPushMsg(user ? 'Push reminders are on.' : 'Push is on. Sign in so the server can send reminders at your chosen times.')
    void syncNow()
  }

  return (
    <Page size="narrow">
      <PageHeader title="Settings" />

      {/* Account */}
      <SectionTitle>Account</SectionTitle>
      <Card>
        {!platform.auth.available ? (
          <div className="flex gap-3">
            <Icon name="user" className="text-ink-3 shrink-0" />
            <div>
              <div className="font-medium">Guest mode</div>
              <p className="text-sm text-ink-2 mt-0.5">Everything is stored on this device only. Export your data below to keep a backup.</p>
            </div>
          </div>
        ) : user ? (
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="size-11 rounded-full" referrerPolicy="no-referrer" />
            ) : (
              <span className="size-11 rounded-full bg-surface-2 grid place-items-center">
                <Icon name="user" />
              </span>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{user.name ?? user.email}</div>
              <div className="text-xs text-ink-3 flex items-center gap-1.5 mt-0.5">
                {sync === 'syncing' ? 'Syncing…' : sync === 'error' ? `Sync error: ${syncError()}` : sync === 'offline' ? 'Offline. Will sync when back online.' : state.lastSyncAt ? `Synced ${new Date(state.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet'}
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => void syncNow()} disabled={sync === 'syncing'}>
              Sync
            </Button>
          </div>
        ) : (
          <div>
            <div className="font-medium">You're using Floor as a guest</div>
            <p className="text-sm text-ink-2 mt-1">Sign in to back up your progress and use it on other devices. Everything you've done so far will be added to your account.</p>
            <Button className="mt-4" block variant="secondary" onClick={() => platform.auth.signIn()}>
              <GoogleMark /> {platform.auth.methodLabel}
            </Button>
          </div>
        )}
        {user && (
          <button type="button" className="text-sm text-ink-3 hover:text-ink-2 mt-4" onClick={() => void signOutAndClear()}>
            Sign out and remove data from this device
          </button>
        )}
      </Card>

      {/* Appearance */}
      <SectionTitle>Appearance</SectionTitle>
      <Card>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2.5">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={s.theme === t.id}
              onClick={() => updateSettings({ theme: t.id })}
              className={cx('rounded-2xl border p-2.5 text-left transition-colors', s.theme === t.id ? 'border-transparent ring-2 ring-accent' : 'border-line hover:bg-surface-2')}
            >
              <span className="block h-14 rounded-xl relative overflow-hidden" style={{ background: t.bg }}>
                <span className="absolute size-8 rounded-full left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }} />
              </span>
              <span className="block text-xs mt-2 text-ink-2">{t.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 divide-y divide-line">
          <Toggle
            label="Discreet mode"
            description="Neutral words during workouts, Quit renamed to Focus, and the app called “Daily” with a plain icon (re-add to Home Screen to update the icon)."
            checked={s.discreet}
            onChange={(v) => updateSettings({ discreet: v })}
          />
        </div>
      </Card>

      {/* Workout */}
      <SectionTitle>Workout</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <Toggle
          label="Haptics"
          description={platform.haptics.supported ? 'Long buzz to squeeze, double tap to release.' : "This device can't vibrate, so you'll hear soft audio cues instead."}
          checked={s.haptics}
          onChange={(v) => updateSettings({ haptics: v })}
        />
        <Toggle label="Soft tones" description="A gentle chime at each phase." checked={s.tones} onChange={(v) => updateSettings({ tones: v })} />
        {coach.voiceSupported && <Toggle label="Voice guide" description="Tells you out loud when to squeeze and when to let go, so you don't have to read. Use headphones in public." checked={s.voice} onChange={(v) => updateSettings({ voice: v })} />}
        <div className="py-2">
          <Slider
            label="Volume"
            value={Math.round(s.volume * 100)}
            min={0}
            max={100}
            step={5}
            format={(v) => `${v}%`}
            onChange={(v) => updateSettings({ volume: v / 100 })}
          />
          <button
            type="button"
            className="text-sm text-accent"
            onClick={() => {
              coach.unlock()
              coach.volume = s.volume
              coach.tone('squeeze')
            }}
          >
            Test sound
          </button>
        </div>
        <Toggle
          label="Keep running in background"
          description="Keeps audio and vibration cues going if your screen locks or you switch apps."
          checked={s.keepRunningInBackground}
          onChange={(v) => updateSettings({ keepRunningInBackground: v })}
        />
        <Toggle
          label="Automatic progression"
          description="Step up after a clean, complete session; hold steady if hard or partial; ease off on fatigue or discomfort."
          checked={s.autoProgress}
          onChange={(v) => updateSettings({ autoProgress: v })}
        />
      </Card>

      {/* Reminders */}
      <SectionTitle action={next && <span className="text-xs text-ink-3">Next: {next.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span>}>
        Reminders
      </SectionTitle>
      <Card>
        <Toggle label="Reminders" description="Consistent daily sessions work best (most programs start at 2 a day)." checked={s.remindersEnabled} onChange={(v) => updateSettings({ remindersEnabled: v })} />
        {s.remindersEnabled && (
          <>
            <ul className="grid gap-3 mt-2">
              {s.reminders.map((r) => (
                <li key={r.id} className={cx('rounded-2xl border border-line p-3', !r.enabled && 'opacity-60')}>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={r.time}
                      aria-label="Reminder time"
                      onChange={(e) => e.target.value && setReminder(r.id, { time: e.target.value })}
                      className="bg-surface-2 border border-line rounded-xl h-10 px-2 text-ink tabular"
                    />
                    <div className="flex-1" />
                    <button
                      type="button"
                      role="switch"
                      aria-checked={r.enabled}
                      aria-label={`Reminder at ${r.time}`}
                      onClick={() => setReminder(r.id, { enabled: !r.enabled })}
                      className={cx('relative w-11 h-6 rounded-full transition-colors', r.enabled ? 'bg-accent-gradient' : 'bg-surface-2 border border-line')}
                    >
                      <span className={cx('absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform', r.enabled && 'translate-x-5')} />
                    </button>
                    <IconButton label={`Delete reminder at ${r.time}`} onClick={() => updateSettings({ reminders: s.reminders.filter((x) => x.id !== r.id) })} className="size-9">
                      <Icon name="close" size={18} />
                    </IconButton>
                  </div>
                  <div className="flex gap-1.5 mt-2.5" role="group" aria-label="Days">
                    {DAYS.map((d, i) => {
                      const on = r.days.includes(i)
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-pressed={on}
                          aria-label={DAY_NAMES[i]}
                          onClick={() => setReminder(r.id, { days: on ? r.days.filter((x) => x !== i) : [...r.days, i].sort() })}
                          className={cx('size-8 rounded-full text-xs font-medium', on ? 'bg-surface-2 text-ink border border-accent/50' : 'text-ink-3 border border-line')}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateSettings({ reminders: [...s.reminders, { id: uid(), time: '18:00', days: [0, 1, 2, 3, 4, 5, 6], enabled: true }] })}
              >
                <Icon name="plus" size={16} /> Add
              </Button>
              {s.reminders.length === 0 && (
                <Button size="sm" variant="ghost" onClick={() => updateSettings({ reminders: DEFAULT_REMINDERS })}>
                  Use 3 a day
                </Button>
              )}
            </div>

            <div className="border-t border-line mt-4 pt-4 grid gap-2.5">
              {platform.notifications.supported && (
                <Button variant="secondary" block onClick={togglePush}>
                  <Icon name="bell" size={18} /> {s.pushEnabled ? 'Turn off push reminders' : 'Turn on push reminders'}
                </Button>
              )}
              {pushMsg && <p className="text-sm text-ink-2">{pushMsg}</p>}
              {platform.notifications.limitation && <p className="text-xs text-ink-3">{platform.notifications.limitation}</p>}
              <Button
                variant="secondary"
                block
                onClick={() =>
                  downloadText('floor-reminders.ics', buildIcs(s.reminders, { title: s.discreet ? 'Daily routine' : 'Floor session', url: window.location.origin + import.meta.env.BASE_URL }), 'text/calendar')
                }
              >
                <Icon name="calendar" size={18} /> Add to calendar (.ics)
              </Button>
              <p className="text-xs text-ink-3">An in-app banner also appears on the Today screen when a session is due.</p>
            </div>
          </>
        )}
      </Card>

      {/* Quit / Focus */}
      <SectionTitle>{copy.title}</SectionTitle>
      <Card className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium flex items-center gap-2">
              {copy.streakNoun}
              {recovery.enabled ? <Badge tone="good">Active</Badge> : <Badge>Not started</Badge>}
            </div>
            <p className="text-xs text-ink-3 mt-0.5">
              {s.discreet
                ? 'Focus streak, triggers, plan, and lessons. Syncs with your account.'
                : 'Streak tracker, urge SOS, trigger insights, blockers, and lessons. Syncs with your account.'}
            </p>
          </div>
          <Link to="/quit" className="text-sm text-accent shrink-0 font-medium">
            {recovery.enabled ? 'Open' : 'Set up'}
          </Link>
        </div>
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-line">
          <div>
            <div className="text-sm font-medium flex items-center gap-2">
              Privacy PIN lock {state.recoveryLock && <Badge tone="good">On</Badge>}
            </div>
            <p className="text-xs text-ink-3 mt-0.5">
              {locked
                ? `Unlock the ${copy.tab} tab to change or remove your PIN.`
                : `Hide the ${copy.tab} section behind a PIN on this device.`}
            </p>
          </div>
          {locked ? (
            <Link to="/quit" className="text-sm text-accent shrink-0">
              Unlock
            </Link>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setPinOpen(true)}>
              {state.recoveryLock ? 'Manage PIN' : 'Set PIN'}
            </Button>
          )}
        </div>
      </Card>

      {/* Data */}
      <SectionTitle>Your data</SectionTitle>
      <Card className="grid gap-2.5">
        <Button variant="secondary" block onClick={() => downloadText(`floor-export-${fileDate()}.json`, exportJson(), 'application/json')}>
          <Icon name="download" size={18} /> Export everything (JSON)
        </Button>
        <Button variant="secondary" block onClick={() => fileInput.current?.click()}>
          <Icon name="share" size={18} /> Import from a backup
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              importJson(await f.text())
              setImportMsg('Backup restored.')
            } catch (err) {
              setImportMsg(err instanceof Error ? err.message : 'Could not read that file.')
            }
            e.target.value = ''
          }}
        />
        {importMsg && <p className="text-sm text-ink-2">{importMsg}</p>}
        <Button variant="danger" block onClick={() => setConfirmReset(true)}>
          Delete all data on this device
        </Button>
      </Card>

      {/* Safety */}
      <SectionTitle>Safety</SectionTitle>
      <Disclaimer />
      <div className="mt-6 text-center text-xs text-ink-3 flex items-center justify-center gap-2">
        Floor · {platform.id === 'telegram' ? 'Telegram' : 'Web'} <Badge>v0.1</Badge>
      </div>

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Delete all data?">
        <p className="text-ink-2">
          This permanently removes every session, baseline test and setting from this device. It can't be undone.
          {user ? ' Data already synced to your account stays in the account.' : ' Export a backup first if you might want it back.'}
        </p>
        <div className="grid gap-2.5 mt-6">
          <Button
            variant="danger"
            onClick={async () => {
              await store.reset()
              setConfirmReset(false)
            }}
          >
            Delete permanently
          </Button>
          <Button variant="secondary" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
      <PinSheet open={pinOpen} hasPin={!!state.recoveryLock} onClose={() => setPinOpen(false)} />
    </Page>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
