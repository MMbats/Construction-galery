-- 0013_developer_role.sql
-- New role: developer (the property developer). Can VIEW their projects' houses, progress, photos
-- and issues; cannot change anything and cannot read buyers' private messages.
-- Run this on its own, BEFORE 0014: PostgreSQL can't use a new enum value in the same run that adds it.
alter type public.app_role add value if not exists 'developer';
