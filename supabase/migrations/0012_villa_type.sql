-- Allow the 'villa' house type (Elimi Meadow Villas: 4 bed, 4 bath, 170 sqm).
-- Safe to run more than once. Run after 0011_projects.sql.
alter table public.houses drop constraint if exists houses_house_type_check;
alter table public.houses
  add constraint houses_house_type_check
  check (house_type in ('bungalow', 'maisonette', 'mansion', 'flat', 'villa'));
