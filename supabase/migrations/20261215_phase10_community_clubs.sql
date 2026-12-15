-- Phase 10: Community & Social Expansion - Habit Clubs

-- Habit Clubs table
create table public.habit_clubs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  category text not null,
  member_count int not null default 1,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Club membership
create table public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.habit_clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  role text not null default 'member' check (role in ('admin','member')),
  unique(club_id, user_id)
);

-- Club activities (posts/updates)
create table public.club_activities (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.habit_clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  reaction text check (reaction in ('like','love','fire')),
  created_at timestamptz not null default now()
);

-- Club badges (earned by members)
create table public.club_badges (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.habit_clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  badge_type text not null check (badge_type in ('founder','active','top_contributor','consecutive')),
  earned_at timestamptz not null default now(),
  unique(club_id, user_id, badge_type)
);

-- Enable RLS
alter table public.habit_clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_activities enable row level security;
alter table public.club_badges enable row level security;

-- RLS: View clubs
create policy "view public clubs" on public.habit_clubs
  for select using (is_public = true or created_by = auth.uid() or exists (
    select 1 from public.club_members cm where cm.club_id = id and cm.user_id = auth.uid()
  ));

-- RLS: Create clubs
create policy "create clubs" on public.habit_clubs
  for insert with check (auth.uid() = created_by);

-- RLS: Update own club
create policy "update own club" on public.habit_clubs
  for update using (created_by = auth.uid());

-- RLS: View club members
create policy "view club members" on public.club_members
  for select using (exists (
    select 1 from public.habit_clubs hc where hc.id = club_id and (
      hc.is_public = true or hc.created_by = auth.uid() or exists (
        select 1 from public.club_members cm where cm.club_id = club_id and cm.user_id = auth.uid()
      )
    )
  ));

-- RLS: Join/leave club
create policy "manage club membership" on public.club_members
  for all using (user_id = auth.uid());

-- RLS: View club activities
create policy "view club activities" on public.club_activities
  for select using (exists (
    select 1 from public.habit_clubs hc where hc.id = club_id and (
      hc.is_public = true or hc.created_by = auth.uid() or exists (
        select 1 from public.club_members cm where cm.club_id = club_id and cm.user_id = auth.uid()
      )
    )
  ));

-- RLS: Post club activities
create policy "post club activities" on public.club_activities
  for insert with check (exists (
    select 1 from public.club_members cm where cm.club_id = club_id and cm.user_id = auth.uid()
  ));

-- RLS: View club badges
create policy "view club badges" on public.club_badges
  for select using (true);

-- Indexes
create index idx_habit_clubs_created_by on public.habit_clubs(created_by);
create index idx_habit_clubs_category on public.habit_clubs(category);
create index idx_habit_clubs_public on public.habit_clubs(is_public);
create index idx_club_members_club on public.club_members(club_id);
create index idx_club_members_user on public.club_members(user_id);
create index idx_club_activities_club on public.club_activities(club_id);
create index idx_club_activities_user on public.club_activities(user_id);
create index idx_club_activities_created on public.club_activities(created_at);
create index idx_club_badges_club on public.club_badges(club_id);
create index idx_club_badges_user on public.club_badges(user_id);

-- Helper functions for updating member counts
create or replace function public.increment_club_members(club_id uuid)
returns void as $$
begin
  update public.habit_clubs
  set member_count = member_count + 1
  where id = club_id;
end;
$$ language plpgsql;

create or replace function public.decrement_club_members(club_id uuid)
returns void as $$
begin
  update public.habit_clubs
  set member_count = greatest(member_count - 1, 1)
  where id = club_id;
end;
$$ language plpgsql;
