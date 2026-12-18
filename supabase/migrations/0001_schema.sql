-- 0001_schema.sql
-- Tables, enums, signup trigger. Row-level security is in 0002, photo bucket in 0003.

create type public.app_role as enum ('admin', 'site_team', 'client');

create type public.build_stage as enum (
  'site_preparation',
  'foundation',
  'walls_and_floors',
  'roof',
  'windows_doors_services',
  'finishes'
);

create table public.houses (
  id            uuid primary key default gen_random_uuid(),
  unit_number   int  not null unique,
  name          text not null,
  current_stage public.build_stage not null default 'site_preparation'
);

create table public.profiles (
  id        uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role      public.app_role not null default 'client'
);

create table public.client_houses (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  house_id uuid not null references public.houses (id) on delete cascade,
  primary key (user_id, house_id)
);

create table public.daily_reports (
  id          uuid primary key default gen_random_uuid(),
  house_id    uuid not null references public.houses (id) on delete cascade,
  report_date date not null default current_date,
  activities  text[] not null default '{}',
  note        text,
  created_by  uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index daily_reports_house_date_idx on public.daily_reports (house_id, report_date desc);

create table public.report_photos (
  id           uuid primary key default gen_random_uuid(),
  report_id    uuid not null references public.daily_reports (id) on delete cascade,
  storage_path text not null,   -- convention: <house_id>/<report_id>/<file>.jpg
  caption      text
);
create index report_photos_report_idx on public.report_photos (report_id);

-- Every new auth user gets a profile. Role is always 'client' here:
-- an admin promotes people to site_team/admin afterwards.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
