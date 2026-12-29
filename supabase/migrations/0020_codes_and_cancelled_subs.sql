-- house codes through an admin function, cancelled buyers keep the time they paid for

create or replace function public.house_codes()
returns table (house_id uuid, code text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select h.id, h.claim_code from public.houses h;
end;
$$;
revoke all on function public.house_codes() from public, anon;
grant execute on function public.house_codes() to authenticated;

-- random() can be predicted, gen_random_uuid() can't. New houses only, codes already sent still work
create or replace function public.new_claim_code()
returns text
language sql volatile set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) & 31), 1), '')
  from (select uuid_send(gen_random_uuid()) as b) r, generate_series(0, 5) i
$$;

create or replace function public.has_active_sub(uid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = uid and s.status <> 'expired' and s.current_period_end > now()
  )
$$;
revoke all on function public.has_active_sub(uuid) from public, anon, authenticated;
