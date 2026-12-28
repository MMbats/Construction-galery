-- buyer invites by email, one-owner house codes, limit on wrong codes

create table if not exists public.buyer_invites (
  email      text not null check (email = lower(trim(email)) and email like '%@%'),
  house_id   uuid not null references public.houses (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (email, house_id)
);
alter table public.buyer_invites enable row level security;
drop policy if exists "buyer invites: admin all" on public.buyer_invites;
create policy "buyer invites: admin all" on public.buyer_invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.apply_buyer_invites(uid uuid, addr text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.client_houses (user_id, house_id)
  select uid, b.house_id from public.buyer_invites b where b.email = lower(trim(addr))
  on conflict do nothing;
  delete from public.buyer_invites where email = lower(trim(addr));
end;
$$;
revoke all on function public.apply_buyer_invites(uuid, text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  if new.email_confirmed_at is not null then
    perform public.apply_invite(new.id, new.email);
    perform public.apply_buyer_invites(new.id, new.email);
  end if;
  return new;
end;
$$;

create or replace function public.handle_user_confirmed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform public.apply_invite(new.id, new.email);
    perform public.apply_buyer_invites(new.id, new.email);
  end if;
  return new;
end;
$$;

-- returns 'linked' (account exists) or 'invited' (waits for sign-up)
create or replace function public.buyer_invite(p_email text, p_house uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  addr text := lower(trim(p_email));
  uid uuid;
  user_role public.app_role;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if not exists (select 1 from public.houses where id = p_house) then raise exception 'House not found'; end if;
  if exists (select 1 from public.invites where email = addr) then
    raise exception 'That email is already invited to the team';
  end if;

  select u.id, p.role into uid, user_role
    from auth.users u join public.profiles p on p.id = u.id
   where lower(u.email) = addr and u.email_confirmed_at is not null;

  if uid is not null then
    if user_role <> 'client' then raise exception 'That email belongs to a team member'; end if;
    insert into public.client_houses (user_id, house_id) values (uid, p_house) on conflict do nothing;
    return 'linked';
  end if;

  insert into public.buyer_invites (email, house_id) values (addr, p_house) on conflict do nothing;
  return 'invited';
end;
$$;
revoke all on function public.buyer_invite(text, uuid) from public, anon;
grant execute on function public.buyer_invite(text, uuid) to authenticated;

-- wrong codes, no policies: only claim_house touches this
create table if not exists public.claim_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists claim_attempts_user_idx on public.claim_attempts (user_id, at);
alter table public.claim_attempts enable row level security;

-- null = wrong code. it can't raise there: the rollback would also undo the attempt row
create or replace function public.claim_house(code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  h uuid;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if coalesce(public.my_role()::text, '') <> 'client' then raise exception 'Only buyer accounts can add a house with a code'; end if;

  perform pg_advisory_xact_lock(hashtext(me::text));
  if (select count(*) from public.claim_attempts a where a.user_id = me and a.at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many wrong codes. Try again in an hour, or ask Nextage for help';
  end if;

  select id into h from public.houses where claim_code = upper(trim(code)) for update;
  if h is null then
    insert into public.claim_attempts (user_id) values (me);
    return null;
  end if;
  if exists (select 1 from public.client_houses c where c.house_id = h and c.user_id = me) then return h; end if;
  if exists (select 1 from public.client_houses c where c.house_id = h) then
    raise exception 'This house already has an owner. Ask Nextage to add you';
  end if;
  insert into public.client_houses (user_id, house_id) values (me, h);
  return h;
end;
$$;

-- internal helper, no need for browsers to call it
revoke all on function public.has_active_sub(uuid) from public, anon, authenticated;
