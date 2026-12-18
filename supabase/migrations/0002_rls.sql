-- 0002_rls.sql
-- Row-level security. Clients see only their own houses; site team can report on any house; admin does everything.

-- Helper functions. SECURITY DEFINER so policies can read profiles/client_houses
-- without triggering recursive policy checks.
create function public.my_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_role() = 'admin', false) $$;

create function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_role() in ('admin', 'site_team'), false) $$;

create function public.owns_house(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.client_houses
    where user_id = auth.uid() and house_id = h
  )
$$;

alter table public.houses        enable row level security;
alter table public.profiles      enable row level security;
alter table public.client_houses enable row level security;
alter table public.daily_reports enable row level security;
alter table public.report_photos enable row level security;

-- profiles: read your own; admin reads and edits all. Nobody else can change roles.
create policy "profiles: read own"   on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles: admin all"  on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- houses: staff see all, clients see theirs, only admin changes them.
create policy "houses: read"         on public.houses for select to authenticated
  using (public.is_staff() or public.owns_house(id));
create policy "houses: admin write"  on public.houses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- client_houses: you see your own links, admin manages all.
create policy "client_houses: read own"  on public.client_houses for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "client_houses: admin all" on public.client_houses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- daily_reports: staff read/create, clients read their houses, admin everything.
create policy "reports: read"   on public.daily_reports for select to authenticated
  using (public.is_staff() or public.owns_house(house_id));
create policy "reports: staff insert" on public.daily_reports for insert to authenticated
  with check (public.is_staff() and created_by = auth.uid());
create policy "reports: admin write"  on public.daily_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- report_photos: same rule, resolved through the report's house.
create policy "photos: read" on public.report_photos for select to authenticated
  using (
    public.is_staff() or exists (
      select 1 from public.daily_reports r
      where r.id = report_id and public.owns_house(r.house_id)
    )
  );
create policy "photos: staff insert" on public.report_photos for insert to authenticated
  with check (public.is_staff());
create policy "photos: admin write"  on public.report_photos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
