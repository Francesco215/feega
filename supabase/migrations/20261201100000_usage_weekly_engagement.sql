begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

create or replace function public.admin_usage_weekly_engagement()
returns table (week date, active bigint, returning_installs bigint, edits bigint, editors bigint)
language sql stable
as $$
  with limits as (
    select 200 as test_edits_per_day
  ),
  events as (
    select install_id, created_at, event
    from public.usage_events
    where ext_version ~ '^\d+\.\d+\.\d+'
  ),
  test_installs as (
    select distinct install_id
    from events, limits
    where event = 'edit'
    group by install_id, date_trunc('day', created_at), limits.test_edits_per_day
    having count(*) > limits.test_edits_per_day
  ),
  real_events as (
    select * from events where install_id not in (select install_id from test_installs)
  ),
  first_weeks as (
    select install_id, min(date_trunc('week', created_at)) as first_week
    from real_events
    group by install_id
  ),
  weekly as (
    select date_trunc('week', created_at) as week,
      install_id,
      count(distinct date_trunc('day', created_at)) as days,
      count(*) filter (where event = 'edit') as edits
    from real_events
    where created_at >= date_trunc('week', now()) - interval '11 weeks'
    group by 1, 2
  )
  select w.week::date,
    count(*),
    count(*) filter (where f.first_week < w.week or w.days >= 2),
    coalesce(sum(w.edits), 0)::bigint,
    count(*) filter (where w.edits > 0)
  from weekly w
  join first_weeks f using (install_id)
  group by 1
  order by 1 desc
$$;

revoke all on function public.admin_usage_weekly_engagement() from public, anon, authenticated;
grant execute on function public.admin_usage_weekly_engagement() to service_role;

commit;
