-- seed.sql: demo houses (needs migration 0010). Safe to re-run: updates type/stage, keeps claim codes.
-- progress_percent is computed by the database from stage + stage_progress.
insert into public.houses (unit_number, name, house_type, current_stage, stage_progress) values
  (4, 'House 4', 'maisonette', 'walls_and_floors', 60),
  (5, 'House 5', 'bungalow',   'foundation',       70),
  (6, 'House 6', 'bungalow',   'walls_and_floors', 85),
  (7, 'House 7', 'maisonette', 'foundation',       25)
on conflict (unit_number) do update
  set house_type = excluded.house_type,
      current_stage = excluded.current_stage,
      stage_progress = excluded.stage_progress;
