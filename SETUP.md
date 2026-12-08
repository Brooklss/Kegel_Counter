# Floor: setup guide

You can try the app **right now with zero setup**: it runs in guest mode and keeps everything on the device.

```powershell
npm install
npm run dev
```

Open <http://localhost:5173>. Everything works (workouts, progression, stats, journal, reports, reminders banner, rhythm mode), except sign-in, cloud sync and push notifications. Those need the steps below. Do them in order; each one is optional, but later steps depend on earlier ones.

| Step | What it unlocks | Time |
|---|---|---|
| 1. Supabase project | the database | 5 min |
| 2. Google sign-in | accounts, sync across devices | 10 min |
| 3. Deploy | a public URL, installable app | 5 min |
| 4. Push keys | push reminders | 5 min |
| 5. Reminder schedule | reminders sent at the right times | 3 min |

---

## 1. Create the Supabase project and database

1. Go to <https://supabase.com/dashboard> and sign in (GitHub sign-in is fine).
2. Click **New project**. Pick a name (e.g. `floor`), set a database password (save it in your password manager), choose the region closest to your users, click **Create new project**, and wait about a minute.
3. In the project, open **Project Settings → API** (or **Settings → API Keys**) and copy:
   - **Project URL** (looks like `https://abcd1234.supabase.co`). The part before `.supabase.co` (`abcd1234`) is your **project ref**.
   - the **anon / publishable** key
   - the **service_role / secret** key (keep this one private)
4. In this folder, copy `.env.example` to `.env.local` and fill in:
   ```
   VITE_SUPABASE_URL=https://abcd1234.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   SUPABASE_SERVICE_ROLE_KEY=<service_role key>
   ```
5. Create the tables. Choose **one** option:

   **Option A: command line (recommended).** The Supabase CLI is already installed with the project.
   ```powershell
   npx supabase login
   ```
   ```powershell
   npx supabase link --project-ref abcd1234
   ```
   (enter the database password from step 2)
   ```powershell
   npm run db:push
   ```
   This creates every table with Row Level Security, the sign-up trigger, the reminder scheduler, and seeds the exercise library and programs.

   **Option B: paste the SQL.** In the dashboard open **SQL Editor → New query**, then paste and **Run** each file in `supabase/migrations/` **in filename order**:
   1. `20261208000100_schema.sql`
   2. `20261208000200_reminder_cron.sql`
   3. `20261208000300_seed_library.sql`

6. (Only when you change exercises or programs in `src/domain/`) run `npm run db:seed` to upload the new library. It reads the service-role key from `.env.local`.

Restart `npm run dev`. Nothing visible changes yet: sign-in appears after step 2.

---

## 2. Google sign-in

### 2a. Create the Google OAuth client

1. Go to <https://console.cloud.google.com/> and select or create a project (top bar → project picker → **New project**, name it `Floor`).
2. Open **APIs & Services → OAuth consent screen** (newer consoles call it **Google Auth Platform → Branding**).
   - User type: **External** → **Create**.
   - App name: `Floor` (or your discreet name), user support email: yours, developer contact: yours → **Save and continue** through the remaining screens.
   - Scopes: the defaults (`email`, `profile`, `openid`) are all you need.
   - Under **Audience / Publishing status**, click **Publish app** so anyone can sign in (otherwise only listed test users can).
3. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**, name: `Floor web`.
   - **Authorized JavaScript origins**, add:
     ```
     http://localhost:5173
     https://YOUR-APP-DOMAIN
     ```
     (add the deployed domain after step 3, e.g. `https://floor.vercel.app`)
   - **Authorized redirect URIs**, add exactly (with your project ref):
     ```
     https://abcd1234.supabase.co/auth/v1/callback
     ```
   - Click **Create** and copy the **Client ID** and **Client secret**.

### 2b. Turn on Google in Supabase

1. Supabase dashboard → **Authentication → Sign In / Providers → Google** → enable it.
2. Paste the **Client ID** and **Client secret** → **Save**.
3. **Authentication → URL Configuration**:
   - **Site URL**: your deployed URL (use `http://localhost:5173` until step 3).
   - **Redirect URLs**, add both:
     ```
     http://localhost:5173/**
     https://YOUR-APP-DOMAIN/**
     ```
4. Restart `npm run dev`. The welcome screen and **Settings → Account** now show **Continue with Google**. Signing in uploads any guest data into the account, then keeps it in sync.

---

## 3. Deploy (GitHub Pages, Vercel or Cloudflare Pages)

The app is a static single-page app: the build output is the `dist/` folder.

### GitHub Pages

`.github/workflows/deploy-pages.yml` builds and publishes the app on every push to `main`, at `https://<user>.github.io/<repo>/` (it sets `BASE_PATH` to the repository name, so every link, the service worker and the Google redirect live under that sub-path).

1. On GitHub, open the repository → **Settings → Pages** → **Build and deployment → Source: GitHub Actions**.
2. Push to `main` (or **Actions → Deploy to GitHub Pages → Run workflow**).
3. The workflow contains this project's browser-safe values (Supabase URL, publishable key, public VAPID key). If they change, set repository **variables** with the same names under **Settings → Secrets and variables → Actions → Variables**; they take priority.
4. In Supabase → **Authentication → URL Configuration**, the Redirect URLs need `https://<user>.github.io/<repo>/**`, and Google's **Authorized JavaScript origins** need `https://<user>.github.io` (origin only, no path).

To test a sub-path build locally (PowerShell): `$env:BASE_PATH='Kegel_Counter'; npm run build; npx vite preview`, then open <http://localhost:4173/Kegel_Counter/>.

### Vercel

1. Push this repository to GitHub.
2. <https://vercel.com/new> → **Import** the repository. Vercel detects Vite. `vercel.json` already sets the build command, output folder and SPA routing.
3. Under **Environment Variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and (after step 4) `VITE_VAPID_PUBLIC_KEY`. Never add the service-role key here.
4. Click **Deploy**. Copy the URL (e.g. `https://floor.vercel.app`).

### Cloudflare Pages (alternative)

1. <https://dash.cloudflare.com> → **Workers & Pages → Create → Pages → Connect to Git** → pick the repository.
2. Framework preset: **Vite** (or none). Build command: `npm run build`. Build output directory: `dist`.
3. Add the same `VITE_*` environment variables → **Save and Deploy**. SPA routing comes from `public/_redirects`.

### After deploying

- Add the deployed URL to **Google → Authorized JavaScript origins** (step 2a) and to **Supabase → URL Configuration** (Site URL + Redirect URLs, step 2b).
- Environment variables are baked in at build time: after changing one, redeploy.
- On a phone, open the URL and choose **Add to Home Screen** (Safari: Share button; Chrome: menu ⋮ → **Install app**).

---

## 4. Push reminder keys

```powershell
npm run gen:vapid
```

It prints three things, ready to copy:

1. `VITE_VAPID_PUBLIC_KEY=…` → add it to `.env.local` **and** to Vercel/Cloudflare environment variables, then redeploy.
2. A `npx supabase secrets set …` command (run `npx supabase login` once first). It stores the private key and a random `CRON_SECRET` for the function. Set `VAPID_SUBJECT` (a `mailto:` address or your site URL) before running the script, or edit it in the printed command.
3. Two `vault.create_secret` SQL lines → used in step 5.

and the command to deploy the reminder function. The project URL and `--project-ref` are filled in from `.env.local`. To keep the output, run `npm run -s gen:vapid > push-secrets.local.txt` (that file name is git-ignored).

Users turn reminders on in **Settings → Reminders → Turn on push reminders**.

> **iPhone and iPad:** Web Push only works after the app is added to the Home Screen (iOS 16.4+). The app explains this to users and falls back to an in-app banner and calendar (.ics) reminders.

---

## 5. Schedule the reminders

The `20261208000200_reminder_cron.sql` migration already created a job that runs every 5 minutes. It needs to know your project URL and the cron secret:

1. Supabase → **SQL Editor → New query**.
2. Paste the two lines printed by `npm run gen:vapid`, with your project ref filled in:
   ```sql
   select vault.create_secret('https://abcd1234.supabase.co', 'project_url');
   select vault.create_secret('<the CRON_SECRET value>', 'cron_secret');
   ```
3. **Run**. Check it's working a few minutes later under **Integrations → Cron → Jobs → floor-send-reminders → History** (or **Database → Cron Jobs**), and under **Edge Functions → send-reminders → Logs**.

If the job ever needs re-creating, re-run `supabase/migrations/20261208000200_reminder_cron.sql` in the SQL editor.

---

## Reference

### npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Local dev server on port 5173 (guest mode works with no config) |
| `npm run build` | Type-check and build the production app into `dist/` |
| `npm run preview` | Serve the production build locally (service worker active) |
| `npm test` | Run the unit tests (engine, timeline, stats, reminders, reports, rhythm) |
| `npm run db:push` | Apply `supabase/migrations/` to the linked Supabase project |
| `npm run db:seed` | Regenerate the seed SQL from `src/domain/` and upsert it via the service-role key |
| `npm run gen:vapid` | Generate push keys + cron secret and print where each goes |
| `npm run gen:icons` | Regenerate the PNG app icons |

### Environment variables

See `.env.example`; each variable is commented there. Only `VITE_*` values reach the browser.

### Training thresholds

Every progression rule (step sizes, caps, deload frequency, discomfort threshold) is in `src/config/training.ts`. Run `npm test` after changing them: the tests check that no program can exceed the caps.

### Telegram Mini App (later)

The app is already a pure SPA with platform code behind adapters in `src/platform/`. The plan, and a partial implementation (haptics, theme), is in `src/platform/telegram/index.ts`. The `telegram-auth` edge function validates Telegram `initData` and looks up linked accounts; session minting is the remaining TODO. The `user_identities` table lets one account hold both a Google and a Telegram identity.
