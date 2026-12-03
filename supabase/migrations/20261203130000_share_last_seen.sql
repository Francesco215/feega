begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

alter table public.share_sessions
  add column if not exists last_seen_at timestamptz;

commit;
