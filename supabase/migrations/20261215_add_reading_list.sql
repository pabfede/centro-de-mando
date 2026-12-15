-- Phase 7: Reading List (Save for Later)
alter table public.habits add column saved_at timestamptz;
alter table public.habits add column is_saved boolean not null default false;

-- Index for reading list queries
create index habits_saved_idx on public.habits(user_id, is_saved) where is_saved = true;
