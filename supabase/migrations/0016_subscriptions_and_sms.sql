-- 0016_subscriptions_and_sms.sql
-- Run after 0015. Safe to re-run. Only ADDS tables, columns and functions: nobody loses access yet.
-- (Locking progress behind an active subscription comes in a later migration, once payments work.)
--
-- 1. Plans + subscriptions + payments. Paystack (card / Apple Pay / M-Pesa) writes these through
--    an Edge Function webhook that uses the service role. Browsers can only READ their own rows,
--    so nobody can make themselves "subscribed" from the browser console.
-- 2. Phone number + SMS consent on the profile (Kenya Data Protection Act: opt-in, opt-out, timestamp).
-- 3. SMS outbox: a queue the sender Edge Function works through. One row = one SMS.
--    dedupe_key is unique, so the same alert can never be queued (and paid for) twice.
-- 4. queue_progress_sms(): fills the outbox on the 7th, 14th, 21st (weekly alert) and 28th (monthly summary).

-- ---------- 1. Plans, subscriptions, payments ----------
create table if not exists public.plans (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,          -- e.g. 'monthly'
  name               text not null,
  price_cents        int  not null check (price_cents > 0),
  currency           text not null default 'USD' check (currency in ('USD', 'KES')),
  interval           text not null default 'monthly' check (interval in ('monthly', 'annually')),
  paystack_plan_code text unique,                   -- PLN_xxx from the Paystack dashboard
  active             boolean not null default true
);
alter table public.plans enable row level security;
drop policy if exists "plans: read" on public.plans;
create policy "plans: read" on public.plans for select to anon, authenticated using (active or public.is_admin());
drop policy if exists "plans: admin all" on public.plans;
create policy "plans: admin all" on public.plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

do $$ begin
  create type public.sub_status as enum ('active', 'past_due', 'cancelled', 'expired');
exception when duplicate_object then null; end $$;

create table if not exists public.subscriptions (
  id                         uuid primary key default gen_random_uuid(),
  user_id                    uuid not null references public.profiles (id) on delete cascade,
  plan_id                    uuid not null references public.plans (id),
  status                     public.sub_status not null default 'active',
  current_period_end         timestamptz not null,
  paystack_customer_code     text,
  paystack_subscription_code text unique,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
-- Read only. No insert/update policy for clients on purpose: only the webhook (service role) and admins write.
drop policy if exists "subs: read own" on public.subscriptions;
create policy "subs: read own" on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "subs: admin all" on public.subscriptions;
create policy "subs: admin all" on public.subscriptions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.payments (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references public.profiles (id) on delete set null,
  subscription_id  uuid references public.subscriptions (id) on delete set null,
  provider         text not null default 'paystack',
  provider_ref     text not null unique,   -- Paystack transaction reference: unique = a replayed webhook can't double-count
  amount_cents     int  not null,
  currency         text not null,
  status           text not null check (status in ('success', 'failed', 'refunded')),
  platform_cents   int,                    -- the developer's share (paid out by Paystack split)
  paystack_fee_cents int,
  paid_at          timestamptz not null default now()
);
create index if not exists payments_user_idx on public.payments (user_id, paid_at desc);
alter table public.payments enable row level security;
drop policy if exists "payments: read own" on public.payments;
create policy "payments: read own" on public.payments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Is this person paid up right now? (Used later to lock progress, and now to decide who gets SMS.)
create or replace function public.has_active_sub(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.status in ('active', 'past_due') and s.current_period_end > now()
  )
$$;

-- ---------- 2. Phone + SMS consent ----------
alter table public.profiles
  add column if not exists phone          text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column if not exists sms_opt_in     boolean not null default false,
  add column if not exists sms_opt_in_at  timestamptz;

-- Clients cannot update profiles directly (that would let them change their own role),
-- so they set phone + consent through this one narrow function.
create or replace function public.set_my_sms(p_phone text, p_opt_in boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare clean text := regexp_replace(coalesce(p_phone, ''), '[\s\-()]', '', 'g');
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if clean ~ '^0[17][0-9]{8}$' then clean := '+254' || substr(clean, 2); end if;   -- 0712 345 678 -> +254712345678
  if clean ~ '^254[17][0-9]{8}$' then clean := '+' || clean; end if;
  if clean = '' then clean := null; end if;
  if clean is not null and clean !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Phone number must look like 0712345678 or +254712345678';
  end if;
  update public.profiles
     set phone = clean,
         sms_opt_in = p_opt_in and clean is not null,
         sms_opt_in_at = case when p_opt_in and clean is not null then now() else null end
   where id = auth.uid();
end;
$$;
revoke all on function public.set_my_sms(text, boolean) from public, anon;
grant execute on function public.set_my_sms(text, boolean) to authenticated;

-- ---------- 3. SMS outbox ----------
create table if not exists public.sms_outbox (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid references public.profiles (id) on delete cascade,
  phone               text not null,
  body                text not null check (char_length(body) <= 160),   -- one SMS, no surprise double charges
  kind                text not null check (kind in ('weekly', 'monthly', 'payment')),
  dedupe_key          text not null unique,
  status              text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempts            int  not null default 0,
  next_attempt_at     timestamptz not null default now(),
  provider_message_id text,
  cost                text,
  error               text,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz
);
create index if not exists sms_outbox_due_idx on public.sms_outbox (status, next_attempt_at);
alter table public.sms_outbox enable row level security;
-- Admins can look at it. No other policies: phone numbers are personal data.
drop policy if exists "sms: admin read" on public.sms_outbox;
create policy "sms: admin read" on public.sms_outbox for select to authenticated using (public.is_admin());

-- Settings the queue function reads. One row only.
create table if not exists public.app_settings (
  id              int primary key default 1 check (id = 1),
  site_url        text not null default 'https://construction-galery.vercel.app',
  sms_enabled     boolean not null default false,       -- master switch: stays OFF until you flip it
  sms_monthly_cap int not null default 2000             -- never send more than this many SMS in a calendar month
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
drop policy if exists "settings: admin all" on public.app_settings;
create policy "settings: admin all" on public.app_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- 4. Fill the outbox ----------
-- slot 1-3 = weekly alert (last 7 days), slot 4 = monthly summary (last 28 days).
-- Only: paid-up buyers, who opted in, have a phone, and own the house. Messages stay plain GSM text (no emoji).
create or replace function public.queue_progress_sms(slot int)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  cfg public.app_settings;
  sent_this_month int;
  queued int := 0;
  r record;
  msg text;
  days int := case when slot = 4 then 28 else 7 end;
begin
  if slot not between 1 and 4 then raise exception 'slot must be 1..4'; end if;
  select * into cfg from public.app_settings where id = 1;
  if not coalesce(cfg.sms_enabled, false) then return 0; end if;

  select count(*) into sent_this_month from public.sms_outbox
   where created_at >= date_trunc('month', now());

  for r in
    select p.id as uid, p.phone, h.id as hid, h.name, h.progress_percent, h.current_stage,
           (select count(*) from public.daily_reports d
             where d.house_id = h.id and d.report_date > current_date - days) as n_reports,
           (select count(*) from public.report_photos ph join public.daily_reports d on d.id = ph.report_id
             where d.house_id = h.id and d.report_date > current_date - days) as n_photos
      from public.profiles p
      join public.client_houses ch on ch.user_id = p.id
      join public.houses h on h.id = ch.house_id
     where p.role = 'client' and p.sms_opt_in and p.phone is not null
       and public.has_active_sub(p.id)
  loop
    exit when sent_this_month + queued >= cfg.sms_monthly_cap;
    if slot < 4 then
      msg := format('Nextage: %s is %s%% done (%s). %s updates this week. Photos: %s/dashboard',
                    left(r.name, 24), r.progress_percent, replace(initcap(replace(r.current_stage::text, '_', ' ')), 'And', '&'),
                    r.n_reports, cfg.site_url);
      if char_length(msg) > 160 then   -- too long: drop the stage name, never cut the link
        msg := format('Nextage: %s is %s%% done. %s updates this week. Photos: %s/dashboard',
                      left(r.name, 24), r.progress_percent, r.n_reports, cfg.site_url);
      end if;
    else
      msg := format('Nextage monthly: %s is %s%% done. %s updates, %s photos this month. Report: %s/dashboard',
                    left(r.name, 24), r.progress_percent, r.n_reports, r.n_photos, cfg.site_url);
    end if;
    if char_length(msg) > 160 then continue; end if;   -- skip rather than send a broken message
    insert into public.sms_outbox (user_id, phone, body, kind, dedupe_key)
    values (r.uid, r.phone, msg, case when slot = 4 then 'monthly' else 'weekly' end,
            format('%s:%s:%s:%s', r.uid, r.hid, to_char(now() at time zone 'Africa/Nairobi', 'YYYY-MM'), slot))
    on conflict (dedupe_key) do nothing;
    if found then queued := queued + 1; end if;
  end loop;
  return queued;
end;
$$;
revoke all on function public.queue_progress_sms(int) from public, anon, authenticated;

-- ---------- Schedules (run these yourself AFTER enabling pg_cron in Database > Extensions) ----------
-- Times are UTC; 07:00 UTC = 10:00 in Nairobi, inside quiet hours (8am-8pm).
-- select cron.schedule('sms-week-1',  '0 7 7 * *',  $$select public.queue_progress_sms(1)$$);
-- select cron.schedule('sms-week-2',  '0 7 14 * *', $$select public.queue_progress_sms(2)$$);
-- select cron.schedule('sms-week-3',  '0 7 21 * *', $$select public.queue_progress_sms(3)$$);
-- select cron.schedule('sms-monthly', '0 7 28 * *', $$select public.queue_progress_sms(4)$$);
