-- Run only after the app that uses house_codes() is live: the older one reads claim_code directly.
-- Site team and developers could read codes from the API and claim a house before its buyer.
-- A column added to houses later needs its own "grant select (column)".
revoke select on public.houses from anon, authenticated;
grant select (id, project_id, unit_number, name, house_type, current_stage, stage_progress, progress_percent)
  on public.houses to authenticated;
