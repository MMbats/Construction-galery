-- seed.sql: demo houses. Safe to re-run.
insert into public.houses (unit_number, name, current_stage) values
  (4, 'House 4', 'walls_and_floors'),
  (5, 'House 5', 'foundation'),
  (6, 'House 6', 'foundation'),
  (7, 'House 7', 'site_preparation')
on conflict (unit_number) do nothing;
