-- 0009_short_codes.sql
-- House codes become 6 characters from an unambiguous alphabet (no 0/O, 1/I): easy to read out and type.
-- 32^6 is about 1 billion combinations. Existing codes are replaced; links already made are unaffected.

create function public.new_claim_code()
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
begin
  for i in 1..6 loop
    result := result || substr(alphabet, 1 + floor(random() * 32)::int, 1);
  end loop;
  return result;
end;
$$;

alter table public.houses alter column claim_code set default public.new_claim_code();
update public.houses set claim_code = public.new_claim_code();
