-- visitors ask for a site visit without an account, admins answer. Safe to re-run.

create table if not exists public.visit_requests (
  id         uuid primary key default gen_random_uuid(),
  project    text not null,
  plot       int check (plot between 1 and 500),
  full_name  text not null check (length(full_name) between 2 and 80),
  phone      text not null check (phone ~ '^\+?[0-9]{9,15}$'),
  visit_day  date not null,
  note       text check (length(note) <= 500),
  status     text not null default 'new' check (status in ('new', 'confirmed', 'declined')),
  created_at timestamptz not null default now()
);
create index if not exists visit_requests_created_idx on public.visit_requests (created_at);
alter table public.visit_requests enable row level security;

-- names and phone numbers: only admins read them, and they can only change the status
revoke all on public.visit_requests from anon, authenticated;
grant select, update (status) on public.visit_requests to authenticated;
drop policy if exists "visits: admin read" on public.visit_requests;
create policy "visits: admin read" on public.visit_requests for select to authenticated using (public.is_admin());
drop policy if exists "visits: admin answer" on public.visit_requests;
create policy "visits: admin answer" on public.visit_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- the only way in for the public. limits stop someone flooding the list
create or replace function public.request_visit(p_project text, p_plot int, p_name text, p_phone text, p_day date, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  tel text := regexp_replace(coalesce(p_phone, ''), '[\s().-]', '', 'g');
  today date := (now() at time zone 'Africa/Nairobi')::date;
begin
  if coalesce(p_project, '') <> 'Elimi Meadows' then raise exception 'Unknown project'; end if;
  if p_plot is not null and p_plot not between 1 and 70 then raise exception 'Unknown plot'; end if;
  if length(trim(coalesce(p_name, ''))) not between 2 and 80 then raise exception 'Enter your name'; end if;
  if tel !~ '^\+?[0-9]{9,15}$' then raise exception 'Enter a valid phone number'; end if;
  if p_day is null or p_day <= today or p_day > today + 90 then raise exception 'Pick a day from tomorrow, within 3 months'; end if;

  perform pg_advisory_xact_lock(hashtext('visit_requests'));
  if (select count(*) from public.visit_requests where phone = tel and created_at > now() - interval '1 day') >= 3
     or (select count(*) from public.visit_requests where created_at > now() - interval '1 day') >= 100 then
    raise exception 'Too many requests today. Please try again tomorrow';
  end if;

  insert into public.visit_requests (project, plot, full_name, phone, visit_day, note)
  values (p_project, p_plot, trim(p_name), tel, p_day, nullif(left(trim(p_note), 500), ''));
end;
$$;
revoke all on function public.request_visit(text, int, text, text, date, text) from public;
grant execute on function public.request_visit(text, int, text, text, date, text) to anon, authenticated;
