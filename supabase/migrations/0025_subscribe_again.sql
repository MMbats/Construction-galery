-- After cancelling, a buyer could pay again at once. Paystack then charges a month from that day,
-- not from the end of the time already paid. So paying again waits until the last 3 days.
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
  if sub.status in ('active', 'cancelled') and sub.current_period_end > now() + interval '3 days' then
    raise exception 'You are already paid until %', to_char(sub.current_period_end, 'DD Mon YYYY');
  end if;
  if (select count(*) from public.checkouts where user_id = p_user and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many tries. Please wait an hour';
  end if;

  insert into public.checkouts (reference, user_id, plan_id) values (ref, p_user, pl.id);
  return jsonb_build_object('reference', ref, 'plan', pl.paystack_plan_code, 'amount', pl.price_cents, 'currency', pl.currency);
end;
$$;

revoke all on function public.paystack_start(uuid, text) from public, anon, authenticated;
grant execute on function public.paystack_start(uuid, text) to service_role;
