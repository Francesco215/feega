begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

alter table public.usage_events drop constraint if exists usage_events_editor_check;
alter table public.usage_events
  add constraint usage_events_editor_check
  check (editor in ('vscode', 'cursor', 'windsurf', 'vscodium', 'other', 'npx', 'desktop')) not valid;

create or replace function public.admin_usage_by_editor()
returns table (editor text, installs bigint, active_7d bigint)
language sql stable
as $$
  select editor,
    count(distinct install_id),
    count(distinct install_id) filter (where created_at >= now() - interval '7 days')
  from public.usage_events
  where created_at >= now() - interval '30 days' and ext_version ~ '^\d+\.\d+\.\d+'
  group by 1
  order by 2 desc
$$;

revoke all on function public.admin_usage_by_editor() from public, anon, authenticated;
grant execute on function public.admin_usage_by_editor() to service_role;

commit;
