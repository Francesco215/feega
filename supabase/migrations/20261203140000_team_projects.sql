begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

create table if not exists public.team_projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  framework text check (char_length(framework) <= 60),
  repo text check (repo ~ '^[a-z0-9_.-]+/[a-z0-9_.-]+$'),
  branch text check (char_length(branch) <= 200),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_opened_at timestamptz not null default now(),
  last_edited_at timestamptz,
  last_edited_by uuid references auth.users (id) on delete set null,
  last_edited_by_name text check (char_length(last_edited_by_name) <= 200)
);

create unique index if not exists team_projects_repo_key
  on public.team_projects (org_id, repo) where repo is not null;
create unique index if not exists team_projects_local_key
  on public.team_projects (org_id, created_by, name) where repo is null;
create index if not exists team_projects_org_opened_idx
  on public.team_projects (org_id, last_opened_at desc);
create index if not exists team_projects_created_by_idx
  on public.team_projects (created_by);
create index if not exists team_projects_last_edited_by_idx
  on public.team_projects (last_edited_by);

create table if not exists public.project_presence (
  project_id uuid not null references public.team_projects (id) on delete cascade,
  org_id uuid not null references public.orgs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null check (char_length(user_name) between 1 and 200),
  surface text not null check (surface in ('local', 'cloud')),
  device text check (char_length(device) <= 120),
  since timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (project_id, user_id, surface)
);

create index if not exists project_presence_org_seen_idx
  on public.project_presence (org_id, last_seen_at desc);
create index if not exists project_presence_user_idx
  on public.project_presence (user_id);

alter table public.share_sessions
  add column if not exists team_project_id uuid references public.team_projects (id) on delete set null;

create index if not exists share_sessions_team_project_idx
  on public.share_sessions (team_project_id);

alter table public.team_projects enable row level security;
alter table public.project_presence enable row level security;

create policy team_projects_read on public.team_projects for select
  using (org_id in (select public.auth_org_ids()));
create policy team_projects_insert on public.team_projects for insert
  with check (org_id in (select public.auth_org_ids()) and created_by = auth.uid());
create policy team_projects_update on public.team_projects for update
  using (org_id in (select public.auth_org_ids()))
  with check (org_id in (select public.auth_org_ids()));

create policy project_presence_read on public.project_presence for select
  using (org_id in (select public.auth_org_ids()));
create policy project_presence_insert on public.project_presence for insert
  with check (org_id in (select public.auth_org_ids()) and user_id = auth.uid());
create policy project_presence_update on public.project_presence for update
  using (org_id in (select public.auth_org_ids()) and user_id = auth.uid())
  with check (org_id in (select public.auth_org_ids()) and user_id = auth.uid());

commit;
