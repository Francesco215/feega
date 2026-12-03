begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

alter table public.share_sessions
  add column if not exists visibility text not null default 'link'
  check (visibility in ('link', 'org'));

commit;
