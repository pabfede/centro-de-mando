-- Template for a new user-owned table. Delete the comments and any
-- sections that don't apply (e.g. drop the user_id column + its policy
-- for a table that isn't per-user data).

create table public.TABLE_NAME (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) default auth.uid(),
  -- add real columns here, e.g.:
  -- title text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.TABLE_NAME enable row level security;

create policy "own TABLE_NAME only" on public.TABLE_NAME
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
