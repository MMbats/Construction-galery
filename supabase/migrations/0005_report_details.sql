-- 0005_report_details.sql
-- House type (for the illustration), and per-report stage, work areas and website flag.

alter table public.houses
  add column house_type text not null default 'maisonette'
  check (house_type in ('bungalow', 'maisonette', 'mansion', 'flat'));

alter table public.daily_reports
  add column stage public.build_stage,                 -- stage the house was in when reported (gives stage start dates)
  add column areas text[] not null default '{}',       -- which part of the building was worked on
  add column is_public boolean not null default false; -- shown on the company website feed
