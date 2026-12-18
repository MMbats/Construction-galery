-- seed.sql: demo houses. Safe to re-run (updates stage/progress/type, keeps claim codes).
insert into public.houses (unit_number, name, house_type, current_stage, progress_percent) values
  (4, 'House 4', 'maisonette', 'walls_and_floors', 35),
  (5, 'House 5', 'bungalow',   'foundation',       15),
  (6, 'House 6', 'bungalow',   'walls_and_floors', 40),
  (7, 'House 7', 'maisonette', 'foundation',       10)
on conflict (unit_number) do update
  set house_type = excluded.house_type,
      current_stage = excluded.current_stage,
      progress_percent = excluded.progress_percent;
