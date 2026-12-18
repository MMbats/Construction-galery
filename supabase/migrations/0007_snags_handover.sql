-- 0007_snags_handover.sql
-- Snag list (defects) and handover checklist.
-- Clients raise snags on their own house; staff work them; ONLY the client can confirm a fix.
-- Status changes go through set_snag_status() so those rules can't be bypassed.

create type public.snag_status as enum ('open', 'in_progress', 'fixed', 'verified');

create table public.snags (
  id          uuid primary key default gen_random_uuid(),
  house_id    uuid not null references public.houses (id) on delete cascade,
  title       text not null check (length(title) between 1 and 120),
  description text,
  area        text,
  photo_path  text,           -- <house_id>/snags/<uuid>.jpg in the report-photos bucket
  status      public.snag_status not null default 'open',
  raised_by   uuid references public.profiles (id) default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index snags_house_idx on public.snags (house_id, created_at desc);
alter table public.snags enable row level security;

create policy "snags: read" on public.snags for select to authenticated
  using (public.is_staff() or public.owns_house(house_id));
create policy "snags: raise" on public.snags for insert to authenticated
  with check ((public.is_staff() or public.owns_house(house_id)) and raised_by = auth.uid() and status = 'open');
create policy "snags: admin write" on public.snags for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create function public.set_snag_status(snag uuid, new_status public.snag_status)
returns void
language plpgsql security definer set search_path = ''
as $$
declare s public.snags;
begin
  select * into s from public.snags where id = snag;
  if s.id is null then raise exception 'Snag not found'; end if;
  if public.is_staff() then
    if new_status = 'verified' then raise exception 'Only the client can confirm a fix'; end if;
  elsif public.owns_house(s.house_id) then
    if not (s.status = 'fixed' and new_status in ('verified', 'open')) then
      raise exception 'You can only confirm, or reopen, an item marked as fixed';
    end if;
  else
    raise exception 'Not allowed';
  end if;
  update public.snags set status = new_status, updated_at = now() where id = snag;
end;
$$;
revoke all on function public.set_snag_status(uuid, public.snag_status) from public, anon;
grant execute on function public.set_snag_status(uuid, public.snag_status) to authenticated;

-- Clients may upload photos for their own house, but only inside <house_id>/snags/
create policy "photos bucket: client snag upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[2] = 'snags'
    and public.owns_house(((storage.foldername(name))[1])::uuid)
  );

-- Handover checklist: admin prepares and marks items ready; the client accepts them.
create table public.handover_items (
  id          uuid primary key default gen_random_uuid(),
  house_id    uuid not null references public.houses (id) on delete cascade,
  label       text not null,
  ready       boolean not null default false,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id)
);
create index handover_items_house_idx on public.handover_items (house_id);
alter table public.handover_items enable row level security;

create policy "handover: read" on public.handover_items for select to authenticated
  using (public.is_staff() or public.owns_house(house_id));
create policy "handover: admin write" on public.handover_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create function public.accept_handover_item(item uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare i public.handover_items;
begin
  select * into i from public.handover_items where id = item;
  if i.id is null or not public.owns_house(i.house_id) then raise exception 'Not allowed'; end if;
  if not i.ready then raise exception 'This item is not ready yet'; end if;
  update public.handover_items set accepted_at = now(), accepted_by = auth.uid() where id = item;
end;
$$;
revoke all on function public.accept_handover_item(uuid) from public, anon;
grant execute on function public.accept_handover_item(uuid) to authenticated;
