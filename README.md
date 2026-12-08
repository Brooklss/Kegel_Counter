# Floor

A calm, data-rich pelvic-floor (Kegel) training app built on progressive overload. Mobile-first installable web app (PWA), ready to become a Telegram Mini App. Every feature is free.

```powershell
npm install
npm run dev
```

It runs immediately in guest mode with no configuration. To add accounts, sync, push reminders and hosting, follow **[SETUP.md](SETUP.md)**.

## What's inside

- **Guided player**: breathing orb that contracts and glows on squeezes and expands on release, elevator floor rings, haptics per phase (with automatic audio fallback on iOS), soft tones, optional voice coach, discreet mode, pause/skip/end early, wake lock, reduced-motion support.
- **Nine evidence-based exercise types**, defined as data: slow holds, quick flicks, elevator, pulses, pelvic-floor drop (reverse Kegel), breath sync, the Knack, pyramids and the endurance ladder.
- **Progressive overload engine**: rate each session (Easy / Just right / Hard / Couldn't finish, plus discomfort). Two good sessions raise one variable by one small step, in rotation. Hard repeats the level; failure or discomfort steps back. Every 4th week is a deload week, and hard caps prevent over-training. A 60-second baseline test sets the starting level, with a re-test every 4 weeks.
- **Programs**: Foundations, Strength, Performance, Postpartum, Men's health and Release (for tightness), plus a custom routine builder. All include relaxation work.
- **Tracking**: week, month (heatmap) and year (contribution grid) views; charts for time under tension, longest hold, flicks, consistency, level and baseline results; streaks with a weekly freeze day; milestones.
- **Journal**: daily symptom sliders plus a custom metric, shown beside training volume with correlation insights.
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
