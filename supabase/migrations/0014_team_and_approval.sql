-- 0014_team_and_approval.sql
-- Run after 0011, 0012 and 0013. Safe to re-run.
--
-- 1. Team: staff and developers are assigned to projects (project_members) and only see those projects.
--    Admins invite people by email; the role is applied when that person signs up AND confirms their email.
-- 2. Approval: site team can only ASK for an update to go on the public website; an admin approves it.
-- 3. Tightening: site team may only change a house's stage/progress; only clients can claim a house.

-- ---------- 1. Project members ----------
create table if not exists public.project_members (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  primary key (user_id, project_id)
);
alter table public.project_members enable row level security;

drop policy if exists "members: read own" on public.project_members;
create policy "members: read own" on public.project_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "members: admin all" on public.project_members;
create policy "members: admin all" on public.project_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Existing site team keep seeing everything they saw before: put them on every current project.
insert into public.project_members (user_id, project_id)
select p.id, pr.id from public.profiles p cross join public.projects pr
where p.role = 'site_team'
on conflict do nothing;

-- Am I a member of this project?
create or replace function public.in_project(p uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.project_members where user_id = auth.uid() and project_id = p) $$;

-- Can I SEE this house? admin: all; client: own; site team / developer: houses in their projects.
create or replace function public.sees_house(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or public.owns_house(h) or (
    public.my_role() in ('site_team', 'developer')
    and exists (select 1 from public.houses x where x.id = h and public.in_project(x.project_id))
  )
$$;

-- Can I WORK on this house (report, upload, handle issues, message the client)? admin, or site team on its project.
create or replace function public.works_on_house(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or (
    public.my_role() = 'site_team'
    and exists (select 1 from public.houses x where x.id = h and public.in_project(x.project_id))
  )
$$;

-- ---------- Policies rewritten to use those helpers ----------
drop policy if exists "projects: read" on public.projects;
create policy "projects: read" on public.projects for select to authenticated
  using (public.is_admin() or public.in_project(id)
         or exists (select 1 from public.houses h where h.project_id = projects.id and public.owns_house(h.id)));

drop policy if exists "houses: read" on public.houses;
create policy "houses: read" on public.houses for select to authenticated
  using (public.sees_house(id));
drop policy if exists "houses: staff update" on public.houses;
create policy "houses: staff update" on public.houses for update to authenticated
  using (public.works_on_house(id)) with check (public.works_on_house(id));

drop policy if exists "reports: read" on public.daily_reports;
create policy "reports: read" on public.daily_reports for select to authenticated
  using (public.sees_house(house_id));
drop policy if exists "reports: staff insert" on public.daily_reports;
create policy "reports: staff insert" on public.daily_reports for insert to authenticated
  with check (public.works_on_house(house_id) and created_by = auth.uid()
              and (not is_public or public.is_admin()));   -- only an admin can publish directly

drop policy if exists "photos: read" on public.report_photos;
create policy "photos: read" on public.report_photos for select to authenticated
  using (exists (select 1 from public.daily_reports r where r.id = report_id and public.sees_house(r.house_id)));
drop policy if exists "photos: staff insert" on public.report_photos;
create policy "photos: staff insert" on public.report_photos for insert to authenticated
  with check (exists (select 1 from public.daily_reports r where r.id = report_id and public.works_on_house(r.house_id)));

drop policy if exists "photos bucket: staff upload" on storage.objects;
create policy "photos bucket: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and public.works_on_house(((storage.foldername(name))[1])::uuid));
drop policy if exists "photos bucket: read" on storage.objects;
create policy "photos bucket: read" on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and public.sees_house(((storage.foldername(name))[1])::uuid));

drop policy if exists "snags: read" on public.snags;
create policy "snags: read" on public.snags for select to authenticated
  using (public.sees_house(house_id));
drop policy if exists "snags: raise" on public.snags;
create policy "snags: raise" on public.snags for insert to authenticated
  with check ((public.works_on_house(house_id) or public.owns_house(house_id)) and raised_by = auth.uid() and status = 'open');

drop policy if exists "handover: read" on public.handover_items;
create policy "handover: read" on public.handover_items for select to authenticated
  using (public.sees_house(house_id));

-- Messages are between the buyer and the company: developers do not read them.
drop policy if exists "messages: read" on public.messages;
create policy "messages: read" on public.messages for select to authenticated
  using (public.works_on_house(house_id) or public.owns_house(house_id));
drop policy if exists "messages: send" on public.messages;
create policy "messages: send" on public.messages for insert to authenticated
  with check ((public.works_on_house(house_id) or public.owns_house(house_id))
              and author = auth.uid() and from_staff = public.is_staff());

create or replace function public.set_snag_status(snag uuid, new_status public.snag_status)
returns void
language plpgsql security definer set search_path = ''
as $$
declare s public.snags;
begin
  select * into s from public.snags where id = snag;
  if s.id is null then raise exception 'Snag not found'; end if;
  if public.works_on_house(s.house_id) then
    if new_status = 'verified' then raise exception 'Only the client can confirm a fix'; end if;
  elsif public.owns_house(s.house_id) then
    if not (s.status = 'fixed' and new_status in ('verified', 'open')) then
      raise exception 'You can only confirm, or reopen, an item marked as fixed';
    end if;
  else
    raise exception 'Not allowed';
  end if;
  update public.snags set status = new_status, updated_at = now() where id = snag;
end;
$$;

-- ---------- 3. Tightening ----------
-- Site team may only move a house's stage and progress; every other field is admin-only.
create or replace function public.guard_house_update()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.is_admin() or auth.uid() is null then return new; end if;  -- admins, and server-side jobs
  if (new.id, new.project_id, new.unit_number, new.name, new.house_type, new.claim_code)
     is distinct from (old.id, old.project_id, old.unit_number, old.name, old.house_type, old.claim_code) then
    raise exception 'Only an admin can change house details';
  end if;
  return new;
end;
$$;
drop trigger if exists houses_guard_update on public.houses;
create trigger houses_guard_update before update on public.houses
  for each row execute function public.guard_house_update();

-- Only buyer accounts can claim a house with a code (stops staff turning themselves into a buyer).
create or replace function public.claim_house(code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(public.my_role()::text, '') <> 'client' then raise exception 'Only buyer accounts can add a house with a code'; end if;
  select id into h from public.houses where claim_code = upper(trim(code));
  if h is null then raise exception 'That code was not recognised'; end if;
  insert into public.client_houses (user_id, house_id) values (auth.uid(), h)
  on conflict do nothing;
  return h;
end;
$$;

-- ---------- Invites ----------
create table if not exists public.invites (
  email       text primary key check (email = lower(trim(email)) and email like '%@%'),
  full_name   text,
  role        public.app_role not null check (role <> 'client'),
  project_ids uuid[] not null default '{}',
  invited_by  uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now()
);
alter table public.invites enable row level security;
drop policy if exists "invites: admin all" on public.invites;
create policy "invites: admin all" on public.invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Give a user the role and projects from their invite, then remove the invite.
create or replace function public.apply_invite(uid uuid, addr text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare i public.invites;
begin
  select * into i from public.invites where email = lower(trim(addr));
  if i.email is null then return; end if;
  update public.profiles set role = i.role, full_name = coalesce(i.full_name, full_name) where id = uid;
  insert into public.project_members (user_id, project_id)
  select uid, unnest(i.project_ids) on conflict do nothing;
  delete from public.invites where email = i.email;
end;
$$;
revoke all on function public.apply_invite(uuid, text) from public, anon, authenticated;

-- Sign-up: create the profile; apply an invite only once the email is CONFIRMED,
-- so nobody can grab a staff role by signing up with someone else's address.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  if new.email_confirmed_at is not null then
    perform public.apply_invite(new.id, new.email);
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
  end if;
  return new;
end;
$$;
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- Admin: add or change a team member. Existing account -> updated now; otherwise -> invite waits for sign-up.
-- role 'client' removes someone from the team (they keep only any houses they own as a buyer).
create or replace function public.team_set(p_email text, p_role public.app_role, p_projects uuid[], p_name text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
  addr text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Only an admin can manage the team'; end if;
  select id into uid from auth.users where lower(email) = addr;
  if uid = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if uid is not null then
    update public.profiles set role = p_role, full_name = coalesce(nullif(trim(p_name), ''), full_name) where id = uid;
    delete from public.project_members where user_id = uid;
    if p_role <> 'client' then
      insert into public.project_members (user_id, project_id) select uid, unnest(coalesce(p_projects, '{}')) on conflict do nothing;
    end if;
    delete from public.invites where email = addr;
    return 'updated';
  end if;
  if p_role = 'client' then
    delete from public.invites where email = addr;
    return 'removed';
  end if;
  insert into public.invites (email, full_name, role, project_ids)
  values (addr, nullif(trim(p_name), ''), p_role, coalesce(p_projects, '{}'))
  on conflict (email) do update set full_name = excluded.full_name, role = excluded.role, project_ids = excluded.project_ids;
  return 'invited';
end;
$$;
revoke all on function public.team_set(text, public.app_role, uuid[], text) from public, anon;
grant execute on function public.team_set(text, public.app_role, uuid[], text) to authenticated;

-- Admin: everyone on the team (with email) plus pending invites.
create or replace function public.team_list()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can see the team'; end if;
  return jsonb_build_object(
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'email', u.email, 'full_name', p.full_name, 'role', p.role,
        'projects', coalesce((select jsonb_agg(m.project_id) from public.project_members m where m.user_id = p.id), '[]'::jsonb)
      ) order by p.role, u.email)
      from public.profiles p join auth.users u on u.id = p.id
      where p.role <> 'client'), '[]'::jsonb),
    'invites', coalesce((
      select jsonb_agg(jsonb_build_object('email', i.email, 'full_name', i.full_name, 'role', i.role, 'projects', to_jsonb(i.project_ids))
                       order by i.created_at)
      from public.invites i), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.team_list() from public, anon;
grant execute on function public.team_list() to authenticated;

-- ---------- 2. Approval for the public website ----------
alter table public.daily_reports
  add column if not exists publish_requested boolean not null default false,
  add column if not exists reviewed_by uuid references public.profiles (id),
  add column if not exists reviewed_at timestamptz;

-- Admin approves (goes live on the website feed) or declines a requested update.
create or replace function public.review_report(report uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can approve website updates'; end if;
  update public.daily_reports
     set is_public = approve, publish_requested = false, reviewed_by = auth.uid(), reviewed_at = now()
   where id = report;
end;
$$;
revoke all on function public.review_report(uuid, boolean) from public, anon;
grant execute on function public.review_report(uuid, boolean) to authenticated;
