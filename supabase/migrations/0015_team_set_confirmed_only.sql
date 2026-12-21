-- 0015_team_set_confirmed_only.sql
-- Fix: adding someone on the Team page used to give an EXISTING account its role at once, even if that
-- account had never confirmed its email (so a stranger could sign up with a staff member's address first).
-- Now only confirmed accounts are updated directly; an unconfirmed one gets an invite that applies on confirmation.
create or replace function public.team_set(p_email text, p_role public.app_role, p_projects uuid[], p_name text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
  addr text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'Only an admin can manage the team'; end if;
  select id into uid from auth.users where lower(email) = addr and email_confirmed_at is not null;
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
