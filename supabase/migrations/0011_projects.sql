-- 0011_projects.sql
-- A "project" groups houses (e.g. Nazarene - Elimi Meadows, with plots 1-70). Safe to re-run.
-- Existing sample houses move into a "Demo project" so the real project starts empty.

create table if not exists public.projects (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  developer  text,
  location   text,
  status     text not null default 'active' check (status in ('planning', 'active', 'completed')),
  created_at timestamptz not null default now()
);
alter table public.projects enable row level security;

-- Real project (empty) and the demo project (holds the current sample houses).
insert into public.projects (name, status)
select 'Nazarene – Elimi Meadows', 'active'
where not exists (select 1 from public.projects where name = 'Nazarene – Elimi Meadows');

insert into public.projects (name, status)
select 'Demo project', 'active'
where not exists (select 1 from public.projects where name = 'Demo project');

alter table public.houses add column if not exists project_id uuid references public.projects (id);
update public.houses
   set project_id = (select id from public.projects where name = 'Demo project')
 where project_id is null;
alter table public.houses alter column project_id set not null;

-- Unit numbers repeat across projects, so uniqueness is per project.
alter table public.houses drop constraint if exists houses_unit_number_key;
create unique index if not exists houses_project_unit_idx on public.houses (project_id, unit_number);

-- Staff see every project. A client sees a project only through a house they own
-- (the houses policy already limits that sub-query to their own houses).
drop policy if exists "projects: read" on public.projects;
create policy "projects: read" on public.projects for select to authenticated
  using (public.is_staff() or exists (select 1 from public.houses h where h.project_id = projects.id));

drop policy if exists "projects: admin write" on public.projects;
create policy "projects: admin write" on public.projects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Public feed now also says which project each update belongs to.
create or replace function public.public_feed(max_rows int default 20)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb) from (
    select r.id, r.report_date, h.name as house, p.name as project, h.house_type, h.progress_percent,
           r.stage, r.activities, r.areas, r.note,
           coalesce((select jsonb_agg(ph.storage_path order by ph.id)
                     from public.report_photos ph where ph.report_id = r.id), '[]'::jsonb) as photos
    from public.daily_reports r
    join public.houses h on h.id = r.house_id
    join public.projects p on p.id = h.project_id
    where r.is_public
    order by r.report_date desc, r.created_at desc
    limit least(greatest(max_rows, 1), 50)
  ) f
$$;
grant execute on function public.public_feed(int) to anon, authenticated;
