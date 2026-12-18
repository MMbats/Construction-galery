-- 0008_messages.sql
-- One conversation per house between the client and the company, optionally about a specific update.

create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  house_id   uuid not null references public.houses (id) on delete cascade,
  report_id  uuid references public.daily_reports (id) on delete set null,
  author     uuid not null references public.profiles (id) default auth.uid(),
  from_staff boolean not null default public.is_staff(),
  body       text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_house_idx on public.messages (house_id, created_at);
alter table public.messages enable row level security;

create policy "messages: read" on public.messages for select to authenticated
  using (public.is_staff() or public.owns_house(house_id));
create policy "messages: send" on public.messages for insert to authenticated
  with check (
    (public.is_staff() or public.owns_house(house_id))
    and author = auth.uid()
    and from_staff = public.is_staff()
  );
create policy "messages: admin write" on public.messages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- When did this user last open this house's conversation? (drives the unread badge)
create table public.message_reads (
  user_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  house_id     uuid not null references public.houses (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, house_id)
);
alter table public.message_reads enable row level security;
create policy "reads: own" on public.message_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
