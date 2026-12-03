set lock_timeout = '5s';
set statement_timeout = '30s';

create table if not exists public.mcp_oauth_clients (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 80),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 10),
  created_at timestamptz not null default now()
);

create table if not exists public.mcp_oauth_codes (
  hash text primary key,
  client_id uuid not null references public.mcp_oauth_clients (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null,
  challenge text not null,
  resource text not null,
  expires_at timestamptz not null
);

create table if not exists public.mcp_oauth_grants (
  access_hash text primary key,
  refresh_hash text not null unique,
  client_id uuid not null references public.mcp_oauth_clients (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  resource text not null,
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_codes_expires_at_idx on public.mcp_oauth_codes (expires_at);
create index if not exists mcp_oauth_grants_user_idx on public.mcp_oauth_grants (user_id);
create index if not exists mcp_oauth_grants_refresh_expires_idx on public.mcp_oauth_grants (refresh_expires_at);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_grants enable row level security;

revoke all on public.mcp_oauth_clients from anon, authenticated;
revoke all on public.mcp_oauth_codes from anon, authenticated;
revoke all on public.mcp_oauth_grants from anon, authenticated;
