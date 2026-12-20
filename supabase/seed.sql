-- seed.sql: demo houses (needs migrations 0010 and 0011). Safe to re-run: updates type/stage, keeps claim codes.
-- progress_percent is computed by the database from stage + stage_progress.
insert into public.houses (project_id, unit_number, name, house_type, current_stage, stage_progress)
select (select id from public.projects where name = 'Demo project'),
       v.unit_number, v.name, v.house_type, v.current_stage::public.build_stage, v.stage_progress
from (values
  (4, 'House 4', 'maisonette', 'walls_and_floors', 60),
  (5, 'House 5', 'bungalow',   'foundation',       70),
  (6, 'House 6', 'bungalow',   'walls_and_floors', 85),
  (7, 'House 7', 'maisonette', 'foundation',       25)
) as v(unit_number, name, house_type, current_stage, stage_progress)
on conflict (project_id, unit_number) do update
  set house_type = excluded.house_type,
      current_stage = excluded.current_stage,
      stage_progress = excluded.stage_progress;
