-- seed.sql: demo houses. Safe to re-run (updates stage/progress, keeps claim codes).
insert into public.houses (unit_number, name, current_stage, progress_percent) values
  (4, 'House 4', 'walls_and_floors', 35),
  (5, 'House 5', 'foundation', 15),
  (6, 'House 6', 'walls_and_floors', 30),
  (7, 'House 7', 'foundation', 10)
on conflict (unit_number) do update
  set current_stage = excluded.current_stage, progress_percent = excluded.progress_percent;
