-- 0006_public_feed.sql
-- Public, read-only feed for the company website. Only reports flagged is_public are exposed,
-- and only house name, date, stage, activities, areas, note and photo paths (no client data).

-- Can anonymous visitors see this photo? (SECURITY DEFINER: anon can't read the tables directly.)
create function public.is_public_photo(path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.report_photos p
    join public.daily_reports r on r.id = p.report_id
    where p.storage_path = path and r.is_public
  )
$$;
grant execute on function public.is_public_photo(text) to anon, authenticated;

create policy "public photos: read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'report-photos' and public.is_public_photo(name));

-- GET/POST  <project-url>/rest/v1/rpc/public_feed   body: {"max_rows": 10}
create function public.public_feed(max_rows int default 20)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb) from (
    select r.id, r.report_date, h.name as house, h.house_type, h.progress_percent,
           r.stage, r.activities, r.areas, r.note,
           coalesce((select jsonb_agg(p.storage_path order by p.id)
                     from public.report_photos p where p.report_id = r.id), '[]'::jsonb) as photos
    from public.daily_reports r
    join public.houses h on h.id = r.house_id
    where r.is_public
    order by r.report_date desc, r.created_at desc
    limit least(greatest(max_rows, 1), 50)
  ) f
$$;
grant execute on function public.public_feed(int) to anon, authenticated;
