-- card payments through Paystack. Only the paystack edge function (service role) can call these.

alter table public.plans add column if not exists paystack_live boolean;
alter table public.payments add column if not exists is_test boolean not null default false;

-- who started which payment. The browser never says who paid: we look the reference up here
create table if not exists public.checkouts (
  reference         text primary key,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  plan_id           uuid not null references public.plans (id),
  customer_code     text,
  subscription_code text,
  created_at        timestamptz not null default now()
);
create index if not exists checkouts_user_idx on public.checkouts (user_id, created_at);
create index if not exists subscriptions_customer_idx on public.subscriptions (paystack_customer_code);
alter table public.checkouts enable row level security;
revoke all on public.checkouts from anon, authenticated;

create or replace function public.paystack_start(p_user uuid, p_plan text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  pl public.plans;
  sub public.subscriptions;
  ref text := 'sp-' || gen_random_uuid();
begin
  if not exists (select 1 from public.profiles where id = p_user and role = 'client') then
    raise exception 'Only buyers can subscribe';
  end if;
  if not exists (select 1 from public.client_houses where user_id = p_user) then
    raise exception 'Add your house first, then subscribe';
  end if;
  select * into pl from public.plans where code = p_plan and active and paystack_plan_code is not null;
  if pl.id is null then raise exception 'Card payments are not open yet'; end if;

  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select * into sub from public.subscriptions where user_id = p_user order by current_period_end desc limit 1;
  if sub.status = 'active' and sub.current_period_end > now() + interval '3 days' then
    raise exception 'You are already paid until %', to_char(sub.current_period_end, 'DD Mon YYYY');
  end if;
  if (select count(*) from public.checkouts where user_id = p_user and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many tries. Please wait an hour';
  end if;

  insert into public.checkouts (reference, user_id, plan_id) values (ref, p_user, pl.id);
  return jsonb_build_object('reference', ref, 'plan', pl.paystack_plan_code, 'amount', pl.price_cents, 'currency', pl.currency);
end;
$$;

-- called after Paystack itself confirmed the charge. Safe to call twice with the same reference
create or replace function public.paystack_record(
  p_ref text, p_amount int, p_currency text, p_customer text, p_plan_code text,
  p_fee int default null, p_paid_at timestamptz default now(), p_test boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  co public.checkouts;
  sub public.subscriptions;
  pl public.plans;
  uid uuid;
  old_code text;
  new_end timestamptz;
begin
  select * into co from public.checkouts where reference = p_ref;
  if co.reference is not null then
    uid := co.user_id;
    select * into pl from public.plans where id = co.plan_id;
  else
    -- a renewal: Paystack makes its own reference, so match the customer and the plan
    select s.user_id into uid from public.subscriptions s where s.paystack_customer_code = p_customer
     order by s.updated_at desc limit 1;
    select * into pl from public.plans where paystack_plan_code = p_plan_code;
    if uid is null or pl.id is null then return jsonb_build_object('result', 'unknown'); end if;
  end if;
  if p_amount is distinct from pl.price_cents or p_currency is distinct from pl.currency then
    return jsonb_build_object('result', 'wrong_amount');
  end if;

  perform pg_advisory_xact_lock(hashtext(uid::text));
  if exists (select 1 from public.payments where provider_ref = p_ref) then
    return jsonb_build_object('result', 'already');
  end if;

  select * into sub from public.subscriptions where user_id = uid order by current_period_end desc limit 1 for update;
  new_end := greatest(coalesce(sub.current_period_end, now()), now())
             + case when pl.interval = 'annually' then interval '12 months' else interval '1 month' end;

  if sub.id is null then
    insert into public.subscriptions (user_id, plan_id, status, current_period_end, paystack_customer_code, paystack_subscription_code)
    values (uid, pl.id, 'active', new_end, p_customer, co.subscription_code) returning * into sub;
  elsif co.reference is not null then
    -- a new card subscription replaces the old one, which must be stopped or the buyer pays twice
    if sub.status <> 'cancelled' and sub.paystack_subscription_code is distinct from co.subscription_code then
      old_code := sub.paystack_subscription_code;
    end if;
    update public.subscriptions
       set plan_id = pl.id, status = 'active', current_period_end = new_end, paystack_customer_code = p_customer,
           paystack_subscription_code = co.subscription_code, updated_at = now()
     where id = sub.id;
  else
    update public.subscriptions
       set plan_id = pl.id, status = case when status = 'cancelled' then status else 'active' end,
           current_period_end = new_end, updated_at = now()
     where id = sub.id;
  end if;

  insert into public.payments (user_id, subscription_id, provider_ref, amount_cents, currency, status, paystack_fee_cents, paid_at, is_test)
  values (uid, sub.id, p_ref, p_amount, p_currency, 'success', p_fee, coalesce(p_paid_at, now()), p_test);
  return jsonb_build_object('result', 'recorded', 'paid_until', new_end, 'stop', old_code);
end;
$$;

-- Paystack can send "subscription created" before or after the charge, so both orders work
create or replace function public.paystack_sub_event(p_code text, p_status public.sub_status, p_customer text default null, p_email text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_code is null then return; end if;
  if p_status <> 'active' then
    update public.subscriptions set status = p_status, updated_at = now()
     where paystack_subscription_code = p_code and status <> 'cancelled';
    return;
  end if;
  if exists (select 1 from public.subscriptions where paystack_subscription_code = p_code) then return; end if;
  update public.subscriptions set paystack_subscription_code = p_code, updated_at = now()
   where paystack_customer_code = p_customer and status = 'active' and paystack_subscription_code is null;
  if found then return; end if;
  update public.checkouts set subscription_code = p_code, customer_code = p_customer
   where reference = (select c.reference from public.checkouts c join auth.users u on u.id = c.user_id
                       where lower(u.email) = lower(p_email) and c.subscription_code is null
                         and not exists (select 1 from public.payments p where p.provider_ref = c.reference)
                       order by c.created_at desc limit 1);
end;
$$;

revoke all on function public.paystack_start(uuid, text) from public, anon, authenticated;
revoke all on function public.paystack_record(text, int, text, text, text, int, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.paystack_sub_event(text, public.sub_status, text, text) from public, anon, authenticated;
grant execute on function public.paystack_start(uuid, text) to service_role;
grant execute on function public.paystack_record(text, int, text, text, text, int, timestamptz, boolean) to service_role;
grant execute on function public.paystack_sub_event(text, public.sub_status, text, text) to service_role;
