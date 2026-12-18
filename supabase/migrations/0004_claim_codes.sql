-- 0004_claim_codes.sql
-- Clients sign up themselves, then enter a house code to link their house.
-- Also adds a progress percentage and lets site team update stage/progress.

alter table public.houses
  add column progress_percent int not null default 0 check (progress_percent between 0 and 100),
  add column claim_code text not null unique default upper(substr(md5(random()::text), 1, 8));

-- Site team marks progress (admin already can via "houses: admin write").
create policy "houses: staff update" on public.houses for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Link the signed-in user to the house with this code.
-- SECURITY DEFINER because clients may not read other houses or write client_houses directly.
create function public.claim_house(code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into h from public.houses where claim_code = upper(trim(code));
  if h is null then raise exception 'That code was not recognised'; end if;
  insert into public.client_houses (user_id, house_id) values (auth.uid(), h)
  on conflict do nothing;
  return h;
end;
$$;

revoke all on function public.claim_house(text) from public, anon;
grant execute on function public.claim_house(text) to authenticated;
