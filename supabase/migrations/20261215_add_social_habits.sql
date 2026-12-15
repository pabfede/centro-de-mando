-- Phase 2: Social Sharing & Habit Collaboration

-- Add visibility setting to habits
alter table public.habits add column is_public boolean not null default false;
alter table public.habits add column visibility text not null default 'private' check (visibility in ('private','public','collaborators'));

-- Collaborators: M:M relation between habits and users
create table public.habit_collaborators (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  collaborator_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique(habit_id, collaborator_id)
);

-- Comments on habits
create table public.habit_comments (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS for collaborators
alter table public.habit_collaborators enable row level security;

create policy "view own habits collaborators" on public.habit_collaborators
  for select using (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    ) or collaborator_id = auth.uid()
  );

create policy "manage own habits collaborators" on public.habit_collaborators
  for all using (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

-- RLS for comments
alter table public.habit_comments enable row level security;

create policy "view comments on accessible habits" on public.habit_comments
  for select using (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and (
        h.user_id = auth.uid() or
        h.is_public = true or
        exists (
          select 1 from public.habit_collaborators hc
          where hc.habit_id = h.id and hc.collaborator_id = auth.uid() and hc.status = 'accepted'
        )
      )
    )
  );

create policy "insert comments on accessible habits" on public.habit_comments
  for insert with check (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and (
        h.user_id = auth.uid() or
        exists (
          select 1 from public.habit_collaborators hc
          where hc.habit_id = h.id and hc.collaborator_id = auth.uid() and hc.status = 'accepted'
        )
      )
    )
  );

-- Update habits RLS to allow viewing shared habits by collaborators
-- Note: If original "own habits only" policy exists, it will be replaced by these more granular policies
drop policy if exists "own habits only" on public.habits;

create policy "view habits" on public.habits
  for select using (
    user_id = auth.uid() or
    is_public = true or
    exists (
      select 1 from public.habit_collaborators hc
      where hc.habit_id = id and hc.collaborator_id = auth.uid() and hc.status = 'accepted'
    )
  );

create policy "insert habits" on public.habits
  for insert with check (auth.uid() = user_id);

create policy "update habits" on public.habits
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "delete habits" on public.habits
  for delete using (auth.uid() = user_id);

-- Update habit_logs RLS to allow viewing logs of shared habits
drop policy if exists "own habit logs only" on public.habit_logs;

create policy "view habit logs" on public.habit_logs
  for select using (
    user_id = auth.uid() or
    exists (
      select 1 from public.habits h
      where h.id = habit_id and (
        h.is_public = true or
        exists (
          select 1 from public.habit_collaborators hc
          where hc.habit_id = h.id and hc.collaborator_id = auth.uid() and hc.status = 'accepted'
        )
      )
    )
  );

create policy "insert habit logs" on public.habit_logs
  for insert with check (auth.uid() = user_id);

create policy "update habit logs" on public.habit_logs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Indexes for performance
create index idx_habit_collaborators_habit on public.habit_collaborators(habit_id);
create index idx_habit_collaborators_collaborator on public.habit_collaborators(collaborator_id);
create index idx_habit_collaborators_status on public.habit_collaborators(status);
create index idx_habit_comments_habit on public.habit_comments(habit_id);
create index idx_habit_comments_user on public.habit_comments(user_id);
create index idx_habits_visibility on public.habits(visibility);
