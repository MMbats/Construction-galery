-- the SMS timer: fills the queue on the 7th, 14th, 21st and 28th, and sends what is waiting every 10 minutes.
-- The timer and the sender share a random secret kept in the vault, so nobody has to know or type it.

alter table public.app_settings add column if not exists functions_url text;

create or replace function public.check_cron_secret(p_secret text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  return exists (select 1 from vault.decrypted_secrets where name = 'sms_cron' and decrypted_secret = p_secret);
end;
$$;
revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

create or replace function public.send_waiting_sms()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  base text := (select functions_url from public.app_settings where id = 1);
begin
  if base is null then return; end if;
  if not exists (select 1 from public.sms_outbox
                  where (status = 'queued' and next_attempt_at <= now())
                     or (status = 'sending' and claimed_at < now() - interval '15 minutes')) then return; end if;
  perform net.http_post(
    url := base || '/sms-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret',
                 (select decrypted_secret from vault.decrypted_secrets where name = 'sms_cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000);
end;
$$;
revoke all on function public.send_waiting_sms() from public, anon, authenticated;

-- skipped on a plain test database
do $do$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then return; end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  if not exists (select 1 from vault.secrets where name = 'sms_cron') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'sms_cron');
  end if;
  -- 07:00 UTC = 10:00 Nairobi
  perform cron.schedule('sms-week-1', '0 7 7 * *', 'select public.queue_progress_sms(1)');
  perform cron.schedule('sms-week-2', '0 7 14 * *', 'select public.queue_progress_sms(2)');
  perform cron.schedule('sms-week-3', '0 7 21 * *', 'select public.queue_progress_sms(3)');
  perform cron.schedule('sms-monthly', '0 7 28 * *', 'select public.queue_progress_sms(4)');
  perform cron.schedule('sms-send', '*/10 * * * *', 'select public.send_waiting_sms()');
end;
$do$;
