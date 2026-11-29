create or replace view public.usage_real_installs as
with sessions as (
  select install_id, session_id,
         max(duration_ms) filter (where event = 'session_end') as duration_ms,
         bool_or(event = 'project_detected') as detected
  from public.usage_events
  group by install_id, session_id
),
installs as (
  select install_id, count(*) as sessions, bool_or(detected) as detected, max(duration_ms) as longest
  from sessions
  group by install_id
)
select install_id
from installs
where not (sessions = 1 and not detected and coalesce(longest, 0) < 5000);
