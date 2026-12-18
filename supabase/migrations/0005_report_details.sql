-- 0005_report_details.sql
-- House type (for the illustration), and per-report stage, work areas and website flag.
-- Safe to re-run: every column uses "if not exists".

alter table public.houses
  add column if not exists house_type text not null default 'maisonette'
  check (house_type in ('bungalow', 'maisonette', 'mansion', 'flat'));

alter table public.daily_reports
  add column if not exists stage public.build_stage,                 -- stage the house was in when reported (gives stage start dates)
  add column if not exists areas text[] not null default '{}',       -- which part of the building was worked on
  add column if not exists is_public boolean not null default false; -- shown on the company website feed
