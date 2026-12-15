-- Phase 5: Email Invites, User Profiles, Notifications

-- User Profiles table
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  bio text check (length(bio) <= 160),
  avatar_emoji text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Email invite tokens (for inviting via email without prior account)
create table public.invite_tokens (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  email text not null,
  invited_by uuid not null references auth.users(id),
  token text not null unique,
  expires_at timestamptz not null,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

-- In-app notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('invite', 'comment', 'joined', 'logged')),
  message text not null,
  habit_id uuid references public.habits(id) on delete cascade,
  related_user_id uuid references auth.users(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- RLS for profiles
alter table public.profiles enable row level security;

create policy "users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "users can view any profile" on public.profiles
  for select using (true);

create policy "users can update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- RLS for invite tokens
alter table public.invite_tokens enable row level security;

create policy "users can view own invite tokens sent" on public.invite_tokens
  for select using (auth.uid() = invited_by);

create policy "users can view invite tokens for their habits" on public.invite_tokens
  for select using (
    exists (
      select 1 from public.habits h
      where h.id = habit_id and h.user_id = auth.uid()
    )
  );

create policy "authenticated users can create invite tokens" on public.invite_tokens
  for insert with check (auth.uid() = invited_by);

-- RLS for notifications
alter table public.notifications enable row level security;

create policy "users can view own notifications" on public.notifications
  for select using (auth.uid() = user_id);

create policy "users can mark own notifications as read" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Indexes for performance
create index idx_invite_tokens_email on public.invite_tokens(email);
create index idx_invite_tokens_habit on public.invite_tokens(habit_id);
create index idx_invite_tokens_token on public.invite_tokens(token);
create index idx_notifications_user on public.notifications(user_id, created_at desc);
create index idx_notifications_habit on public.notifications(habit_id);
create index idx_profiles_created on public.profiles(created_at);
