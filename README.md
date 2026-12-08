# Floor

A pelvic-floor (Kegel) training app for men (erection rigidity, stamina and ejaculatory control) built on session-to-session progressive overload. Mobile-first installable web app (PWA), ready to become a Telegram Mini App. Every feature is free.

```powershell
npm install
npm run dev
```

It runs immediately in guest mode with no configuration. To add accounts, sync, push reminders and hosting, follow **[SETUP.md](SETUP.md)**.

## What's inside

- **Guided player**: breathing orb that contracts and glows on squeezes and expands on release, elevator floor rings, haptics per phase (with automatic audio fallback on iOS), soft tones, optional voice coach, discreet mode, pause/skip/end early, wake lock, reduced-motion support.
- **Nine evidence-based exercise types**, defined as data: rigidity holds, control flicks, arousal elevator, stamina pulses, reverse Kegels, breath control, the urge lock, rigidity pyramids and the stamina hold.
- **Progressive overload engine**: each session is prescribed from the last one. Every rep completed cleanly (rated Easy or Solid) steps up one variable; Hard or a partial session holds steady; fatigue or discomfort steps back and schedules a lighter recovery session with extra reverse Kegels. Sessions stay within 30–50 quality contractions; every 4th week is a deload week. A baseline test sets the starting level, re-tested every 4 weeks.
- **Programs**: Foundations, Rigidity, Stamina & control, Peak performance and Reset (for tightness or pain), plus a custom routine builder. All include relaxation work.
- **Tracking**: week, month (heatmap) and year (contribution grid) views; charts for time under tension, longest hold, flicks, consistency, level and baseline results; streaks with a weekly freeze day; milestones.
- **Account badge** on every screen (Google avatar or initials, sync status), offline-first storage with an automatic sync queue.
- **Reports**: weekly and monthly summary cards (image/PDF), CSV/JSON export, and a printable physiotherapist report.
- **Reminders**: 3-a-day defaults, Web Push through a scheduled Supabase function, an in-app banner and .ics calendar export.
- **Rhythm mode**: follow a moving target line, hold the screen while squeezing, and get scored on timing.
- **Safety**: onboarding education, a not-medical-advice note, and a physio suggestion plus a switch to the relaxation program after repeated discomfort.

## Project layout

```
src/
  config/training.ts   every progression threshold and cap
  domain/              pure logic + data (exercises, programs, engine, stats, reports), unit-tested
  player/              workout player (timeline runner, orb, cues, rating)
  pages/               screens
  components/          UI kit and charts
  data/                local-first store (IndexedDB), actions, Supabase sync
  platform/            adapters: web (now) and telegram (stub + plan)
  sw.ts                service worker: offline, push, notification clicks
supabase/
  migrations/          schema + RLS, reminder cron, seeded library
  functions/           send-reminders (Web Push), telegram-auth (scaffold)
scripts/               seed, VAPID key generation, icon generation
```

## Tests

```powershell
npm test
```

> Floor offers general exercise guidance and is not medical advice.
