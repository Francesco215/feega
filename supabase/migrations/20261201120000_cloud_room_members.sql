begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

create table if not exists public.cloud_room_members (
  room text not null,
  user_id uuid not null,
  expires_at timestamptz not null,
  primary key (room, user_id)
);

create index if not exists cloud_room_members_expires_at_idx on public.cloud_room_members (expires_at);

alter table public.cloud_room_members enable row level security;

revoke all on public.cloud_room_members from anon, authenticated;
grant select on public.cloud_room_members to authenticated;

drop policy if exists "a member reads their own room seats" on public.cloud_room_members;

create policy "a member reads their own room seats"
on public.cloud_room_members
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "cloud room members receive" on realtime.messages;

create policy "cloud room members receive"
on realtime.messages
for select
to authenticated
using (
  extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'cloud-room:%'
  and exists (
    select 1
    from public.cloud_room_members m
    where m.room = (select realtime.topic())
      and m.user_id = (select auth.uid())
      and m.expires_at > now()
  )
);

drop policy if exists "cloud room members send" on realtime.messages;

create policy "cloud room members send"
on realtime.messages
for insert
to authenticated
with check (
  extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'cloud-room:%'
  and exists (
    select 1
    from public.cloud_room_members m
    where m.room = (select realtime.topic())
      and m.user_id = (select auth.uid())
      and m.expires_at > now()
  )
);

commit;
