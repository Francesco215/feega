begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

insert into public.usage_event_kinds (event) values
  ('no_project'), ('framework_unsupported'), ('dev_server_failed')
on conflict (event) do nothing;

commit;
