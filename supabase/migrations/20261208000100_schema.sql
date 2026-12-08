-- Floor: core schema with Row Level Security on every table.
-- Users can only read and write their own rows. The exercise library and
-- built-in programs are readable by everyone and writable only by the service role.

create extension if not exists pgcrypto;

-- ── Profiles ────────────────────────────────────────────────────────────────
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  settings      jsonb not null default '{}'::jsonb,
  timezone      text,
  onboarded     boolean not null default false,
  rhythm_best   integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- One account, many sign-in identities (Google today, Telegram later).
-- provider_user_id is the provider's stable id (Google "sub", Telegram user id).
create table public.user_identities (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  provider          text not null check (provider in ('google', 'telegram', 'email')),
  provider_user_id  text not null,
  telegram_chat_id  bigint,
  created_at        timestamptz not null default now(),
  unique (provider, provider_user_id)
);
create index on public.user_identities (user_id);

-- Create the profile + identity row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;

  if coalesce(new.raw_app_meta_data ->> 'provider', '') in ('google', 'email') then
    insert into public.user_identities (user_id, provider, provider_user_id)
    values (
      new.id,
      new.raw_app_meta_data ->> 'provider',
      coalesce(new.raw_user_meta_data ->> 'sub', new.raw_user_meta_data ->> 'provider_id', new.id::text)
    )
    on conflict (provider, provider_user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Library ─────────────────────────────────────────────────────────────────
create table public.exercises (
  id          text primary key,
  name        text not null,
  category    text not null,
  summary     text not null,
  definition  jsonb not null,
  updated_at  timestamptz not null default now()
);

-- Built-in programs have owner_id = null; custom programs belong to a user.
create table public.programs (
  id           text primary key,
  owner_id     uuid references auth.users (id) on delete cascade,
  name         text not null,
  tagline      text,
  description  text,
  definition   jsonb not null,
  is_builtin   boolean not null default false,
  updated_at   timestamptz not null default now()
);
create index on public.programs (owner_id);

-- ── Training state & logs ───────────────────────────────────────────────────
create table public.user_program_state (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  program_id           text not null,
  level                integer not null default 0 check (level >= 0),
  good_streak          integer not null default 0,
  started_at           timestamptz not null default now(),
  last_progression_at  timestamptz,
  last_change          jsonb,
  discomfort_at        timestamptz[] not null default '{}',
  safety_notice_at     timestamptz,
  updated_at           timestamptz not null default now()
);

create table public.sessions (
  id              uuid primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  kind            text not null default 'workout' check (kind in ('workout', 'rhythm')),
  program_id      text not null,
  program_name    text not null,
  level           integer not null default 0,
  deload          boolean not null default false,
  completed       boolean not null default true,
  rating          text check (rating in ('easy', 'right', 'hard', 'failed')),
  discomfort      boolean not null default false,
  notes           text,
  started_at      timestamptz not null,
  ended_at        timestamptz not null,
  duration_s      integer not null default 0,
  tension_s       numeric(8, 1) not null default 0,
  longest_hold_s  numeric(5, 1) not null default 0,
  flicks          integer not null default 0,
  contractions    integer not null default 0,
  score           integer,
  updated_at      timestamptz not null default now()
);
create index on public.sessions (user_id, started_at desc);

create table public.session_sets (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references public.sessions (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  block_index     integer not null,
  exercise_id     text not null,
  set_index       integer not null,
  target_reps     integer not null,
  completed_reps  integer not null,
  target_hold_s   numeric(5, 1) not null default 0,
  tension_s       numeric(8, 1) not null default 0,
  unique (session_id, block_index, set_index)
);
create index on public.session_sets (user_id);

create table public.baseline_tests (
  id              uuid primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  taken_at        timestamptz not null,
  longest_hold_s  numeric(5, 1) not null,
  flicks_10s      integer not null,
  updated_at      timestamptz not null default now()
);
create index on public.baseline_tests (user_id, taken_at);

create table public.symptom_logs (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  date         date not null,
  leaks        smallint not null check (leaks between 0 and 10),
  urgency      smallint not null check (urgency between 0 and 10),
  confidence   smallint not null check (confidence between 0 and 10),
  custom       smallint check (custom between 0 and 10),
  custom_name  text,
  note         text,
  updated_at   timestamptz not null default now(),
  unique (user_id, date)
);

create table public.achievements (
  user_id         uuid not null references auth.users (id) on delete cascade,
  achievement_id  text not null,
  earned_at       timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ── Reminders ───────────────────────────────────────────────────────────────
create table public.reminders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  local_id      text not null,
  time_local    time not null,
  days          smallint[] not null default '{0,1,2,3,4,5,6}',
  timezone      text not null default 'UTC',
  enabled       boolean not null default true,
  channel       text not null default 'push' check (channel in ('push', 'telegram')),
  last_sent_at  timestamptz,
  unique (user_id, local_id)
);
create index on public.reminders (enabled, channel);

create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

-- ── Row Level Security ──────────────────────────────────────────────────────
alter table public.profiles            enable row level security;
alter table public.user_identities     enable row level security;
alter table public.exercises           enable row level security;
alter table public.programs            enable row level security;
alter table public.user_program_state  enable row level security;
alter table public.sessions            enable row level security;
alter table public.session_sets        enable row level security;
alter table public.baseline_tests      enable row level security;
alter table public.symptom_logs        enable row level security;
alter table public.achievements        enable row level security;
alter table public.reminders           enable row level security;
alter table public.push_subscriptions  enable row level security;

-- profiles: own row only
create policy "profiles: read own"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- identities: readable by owner; written only by the server (trigger / edge functions)
create policy "identities: read own" on public.user_identities for select to authenticated using (user_id = (select auth.uid()));

-- library: public read
create policy "exercises: read all" on public.exercises for select to anon, authenticated using (true);

-- programs: built-ins readable by all; custom programs fully owned
create policy "programs: read builtin or own" on public.programs for select to anon, authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "programs: insert own" on public.programs for insert to authenticated with check (owner_id = (select auth.uid()) and not is_builtin);
create policy "programs: update own" on public.programs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()) and not is_builtin);
create policy "programs: delete own" on public.programs for delete to authenticated using (owner_id = (select auth.uid()));

-- Every per-user table: full CRUD on own rows only.
do $$
declare t text;
begin
  foreach t in array array[
    'user_program_state', 'sessions', 'session_sets', 'baseline_tests',
    'symptom_logs', 'achievements', 'reminders', 'push_subscriptions'
  ] loop
    execute format('create policy "%1$s: read own"   on public.%1$I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: insert own" on public.%1$I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: update own" on public.%1$I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "%1$s: delete own" on public.%1$I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- A session's sets must belong to a session the same user owns.
create policy "session_sets: parent owned" on public.session_sets as restrictive for insert to authenticated
  with check (exists (select 1 from public.sessions s where s.id = session_id and s.user_id = (select auth.uid())));
