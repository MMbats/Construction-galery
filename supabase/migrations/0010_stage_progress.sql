-- 0010_stage_progress.sql
-- One source of truth for progress: the site team sets the STAGE and how far through that stage
-- the work is (stage_progress, 0-100). The overall % is computed here from stage weights, so the
-- client never sees numbers that contradict each other.
-- Weights in build order (site prep, foundation, walls & floors, roof, windows/doors/services, finishes): 5, 15, 35, 15, 20, 10.
-- If you change them, change WEIGHTS in src/lib/stages.js too (the report form shows a live preview).

alter table public.houses
  add column if not exists stage_progress int not null default 0 check (stage_progress between 0 and 100);

create or replace function public.compute_house_progress()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  weights constant int[] := array[5, 15, 35, 15, 20, 10];
  idx int := array_position(enum_range(null::public.build_stage), new.current_stage);
  done int := 0;
begin
  for i in 1 .. idx - 1 loop
    done := done + weights[i];
  end loop;
  new.progress_percent := round(done + weights[idx] * new.stage_progress / 100.0);
  return new;
end;
$$;

drop trigger if exists houses_compute_progress on public.houses;
create trigger houses_compute_progress
  before insert or update of current_stage, stage_progress on public.houses
  for each row execute function public.compute_house_progress();

-- Recompute existing rows
update public.houses set stage_progress = stage_progress;
