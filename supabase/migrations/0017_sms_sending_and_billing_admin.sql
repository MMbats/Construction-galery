-- 0017_sms_sending_and_billing_admin.sql
-- Run after 0016. Safe to re-run.
--
-- 1. The $25/month plan.
-- 2. claim_sms_batch(): the SMS sender (an Edge Function) takes queued messages with this, so two runs at
--    the same time can never both send the same SMS (FOR UPDATE SKIP LOCKED). Only the server can call it.
-- 3. Admin tools: list buyers with their subscription, mark a buyer as paid (bank transfer / cash, until
--    Paystack is live), queue a test SMS to yourself, and run a weekly/monthly queue by hand.

-- ---------- 1. Plan ----------
-- Price is in cents: 2500 = $25.00. If Nextage only has a KES bank account, switch to KES later
-- (e.g. 325000 = KES 3,250.00) to match the Paystack plan.
insert into public.plans (code, name, price_cents, currency, interval)
values ('monthly', 'Monthly progress updates', 2500, 'USD', 'monthly')
on conflict (code) do update set price_cents = excluded.price_cents, currency = excluded.currency, name = excluded.name;

-- Payments: admins may record manual ones.
drop policy if exists "payments: admin all" on public.payments;
create policy "payments: admin all" on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- 2. Sending ----------
alter table public.sms_outbox add column if not exists claimed_at timestamptz;
alter table public.sms_outbox drop constraint if exists sms_outbox_kind_check;
alter table public.sms_outbox add constraint sms_outbox_kind_check check (kind in ('weekly', 'monthly', 'payment', 'test'));

create or replace function public.claim_sms_batch(max_rows int default 50)
returns setof public.sms_outbox
language plpgsql security definer set search_path = ''
as $$
begin
  -- A run that crashed mid-way leaves rows in 'sending': give them back to the queue after 15 minutes.
  update public.sms_outbox set status = 'queued'
   where status = 'sending' and claimed_at < now() - interval '15 minutes';

  return query
  update public.sms_outbox o
     set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
   where o.id in (
     select id from public.sms_outbox
      where status = 'queued' and next_attempt_at <= now()
      order by created_at
      limit least(max_rows, 100)
      for update skip locked)
  returning o.*;
end;
$$;
revoke all on function public.claim_sms_batch(int) from public, anon, authenticated;
grant execute on function public.claim_sms_batch(int) to service_role;

-- ---------- 3. Admin tools ----------
-- Buyers, their houses, phone/SMS consent and subscription. Emails live in auth.users, hence a function.
create or replace function public.billing_list()
returns table (id uuid, email text, full_name text, phone text, sms_opt_in boolean,
               houses text[], status public.sub_status, paid_until timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
  select p.id, u.email::text, p.full_name, p.phone, p.sms_opt_in,
         coalesce(array(select h.name from public.client_houses ch join public.houses h on h.id = ch.house_id
                         where ch.user_id = p.id order by h.name), '{}'),
         s.status, s.current_period_end
    from public.profiles p
    join auth.users u on u.id = p.id
    left join lateral (select * from public.subscriptions x where x.user_id = p.id
                        order by x.current_period_end desc limit 1) s on true
   where p.role = 'client'
   order by u.email;
end;
$$;
revoke all on function public.billing_list() from public, anon;
grant execute on function public.billing_list() to authenticated;

-- Mark a buyer as paid for N months (payment received outside Paystack). Records a 'manual' payment
-- so there is always a paper trail of who extended what.
create or replace function public.admin_mark_paid(p_user uuid, p_months int default 1)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  pl public.plans;
  sub public.subscriptions;
  new_end timestamptz;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_months not between 1 and 12 then raise exception 'Months must be 1 to 12'; end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'client') then
    raise exception 'That person is not a buyer';
  end if;
  select * into pl from public.plans where code = 'monthly';
  select * into sub from public.subscriptions where user_id = p_user order by current_period_end desc limit 1;

  new_end := greatest(coalesce(sub.current_period_end, now()), now()) + make_interval(months => p_months);
  if sub.id is null then
    insert into public.subscriptions (user_id, plan_id, status, current_period_end)
    values (p_user, pl.id, 'active', new_end) returning * into sub;
  else
    update public.subscriptions set status = 'active', current_period_end = new_end, updated_at = now()
     where id = sub.id;
  end if;

  insert into public.payments (user_id, subscription_id, provider, provider_ref, amount_cents, currency, status)
  values (p_user, sub.id, 'manual', 'manual-' || gen_random_uuid(), pl.price_cents * p_months, pl.currency, 'success');
  return new_end;
end;
$$;
revoke all on function public.admin_mark_paid(uuid, int) from public, anon;
grant execute on function public.admin_mark_paid(uuid, int) to authenticated;

-- Queue a test SMS to the admin's own phone (set it on the Billing page first).
create or replace function public.admin_test_sms()
returns void
language plpgsql security definer set search_path = ''
as $$
declare ph text;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select phone into ph from public.profiles where id = auth.uid();
  if ph is null then raise exception 'Save your own phone number first'; end if;
  insert into public.sms_outbox (user_id, phone, body, kind, dedupe_key)
  values (auth.uid(), ph, 'Nextage test: SMS updates are working.', 'test', 'test:' || gen_random_uuid());
end;
$$;
revoke all on function public.admin_test_sms() from public, anon;
grant execute on function public.admin_test_sms() to authenticated;

-- Run a queue by hand (the monthly schedule does this automatically). Dedupe keys stop repeats.
create or replace function public.admin_queue_sms(slot int)
returns int
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return public.queue_progress_sms(slot);
end;
$$;
revoke all on function public.admin_queue_sms(int) from public, anon;
grant execute on function public.admin_queue_sms(int) to authenticated;
