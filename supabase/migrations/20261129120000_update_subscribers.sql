set lock_timeout = '5s';
set statement_timeout = '30s';

create table if not exists public.update_subscribers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null unique check (email = lower(email) and length(email) <= 254)
);

alter table public.update_subscribers enable row level security;

revoke all on public.update_subscribers from anon, authenticated;
