-- annual plan: $20/month, billed once a year ($240)
insert into public.plans (code, name, price_cents, currency, interval)
values ('annual', 'Annual progress updates', 24000, 'USD', 'annually')
on conflict (code) do update set price_cents = excluded.price_cents, currency = excluded.currency, name = excluded.name, interval = excluded.interval;

-- 12 months = the annual plan and its price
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
  select * into pl from public.plans where code = case when p_months = 12 then 'annual' else 'monthly' end;
  select * into sub from public.subscriptions where user_id = p_user order by current_period_end desc limit 1 for update;

  new_end := greatest(coalesce(sub.current_period_end, now()), now()) + make_interval(months => p_months);
  if sub.id is null then
    insert into public.subscriptions (user_id, plan_id, status, current_period_end)
    values (p_user, pl.id, 'active', new_end) returning * into sub;
  else
    update public.subscriptions set plan_id = pl.id, status = 'active', current_period_end = new_end, updated_at = now()
     where id = sub.id;
  end if;

  insert into public.payments (user_id, subscription_id, provider, provider_ref, amount_cents, currency, status)
  values (p_user, sub.id, 'manual', 'manual-' || gen_random_uuid(),
          case when p_months = 12 then pl.price_cents else pl.price_cents * p_months end, pl.currency, 'success');
  return new_end;
end;
$$;
