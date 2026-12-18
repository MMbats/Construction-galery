-- 0003_storage.sql
-- Private photo bucket. Files are stored as <house_id>/<report_id>/<file>.jpg,
-- so the first folder name tells us which house a photo belongs to.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "photos bucket: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and public.is_staff());

create policy "photos bucket: read" on storage.objects for select to authenticated
  using (
    bucket_id = 'report-photos'
    and (public.is_staff() or public.owns_house(((storage.foldername(name))[1])::uuid))
  );

create policy "photos bucket: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and public.is_admin());
