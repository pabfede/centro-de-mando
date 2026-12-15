-- Habits & Exercise tracking (Module 8)
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) default auth.uid(),
  name text not null,
  description text,
  category text not null default 'general' check (category in ('exercise','learning','wellness','other','general')),
  streak_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Daily habit check-ins
create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) default auth.uid(),
  habit_id uuid not null references public.habits(id) on delete cascade,
  logged_date date not null,
  completed boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(habit_id, logged_date)
);

-- Quick capture inbox (Module 10)
create table public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) default auth.uid(),
  title text not null,
  content text,
  category text,
  processed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.inbox_items enable row level security;

create policy "own habits only" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own habit logs only" on public.habit_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own inbox items only" on public.inbox_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
