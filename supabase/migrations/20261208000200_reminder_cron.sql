-- Scheduled push reminders: every 5 minutes, call the `send-reminders` edge
-- function, which sends Web Push to anyone whose reminder time just passed in
-- their own time zone.
--
-- The job reads two Vault secrets at run time (see SETUP.md step 5):
--   project_url  e.g. https://abcd1234.supabase.co
--   cron_secret  the same random value you set as the function's CRON_SECRET
-- Until both exist the job simply does nothing useful; it never breaks the app.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('floor-send-reminders')
where exists (select 1 from cron.job where jobname = 'floor-send-reminders');

select cron.schedule(
  'floor-send-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000
  )
  where exists (select 1 from vault.decrypted_secrets where name = 'project_url');
  $$
);
