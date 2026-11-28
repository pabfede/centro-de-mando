---
name: create-migration
description: Scaffold a new Supabase migration for this project, following its existing conventions (uuid primary keys, auth.users ownership, RLS, timestamps), then validate it before you run it.
argument-hint: <short description of the table/change>
---

# Create Migration

The user invoked this with: $ARGUMENTS

If $ARGUMENTS is empty, ask what table or schema change is needed before doing anything else.

## Step 1 — Create the migration file

Run (this generates the correctly-timestamped filename):

```bash
npx supabase migration new <kebab-case-name-from-$ARGUMENTS>
```

This creates an empty file at `supabase/migrations/<timestamp>_<name>.sql`.

## Step 2 — Write the SQL, following this project's conventions

Base it on `template.sql` in this skill's directory, and the existing migration at `supabase/migrations/20261118160554_init_notes_kanban.sql` for a working example. The conventions, inferred from that file:

- Lowercase SQL keywords.
- Every table lives in the `public` schema: `create table public.<name> (...)`.
- Standard primary key: `id uuid primary key default gen_random_uuid()`.
- User-owned tables (the default — most tables in this app are per-user data) get:
  - `user_id uuid not null references auth.users(id) default auth.uid()`
  - `alter table public.<name> enable row level security;`
  - `create policy "own <name> only" on public.<name> for all using (auth.uid() = user_id) with check (auth.uid() = user_id);`
- Every table gets `created_at timestamptz not null default now()` and `updated_at timestamptz not null default now()`.
- Only skip the `user_id`/RLS/policy block for genuinely shared/non-user-owned data (rare in this app) — and say explicitly in your response that you're skipping it and why.

## Step 3 — Validate before running anything

```bash
node .claude/skills/create-migration/scripts/validate-migration.js supabase/migrations/<the-new-file>.sql
```

This checks for the standard uuid primary key, timestamps, and — critically — that any table with a `user_id` column actually has RLS enabled and an ownership policy. Fix anything it reports as `ERROR` before continuing; `WARNING`s are judgment calls (e.g. a deliberately shared table).

## Step 4 — Hand off, don't push

Do **not** run `npx supabase db push` or `db push --remote` yourself — that applies the migration to the real database and should be a decision the user makes explicitly, not something that happens as a side effect of asking for a migration. Tell them the file is ready, validated, and awaiting `npx supabase db push` when they want to apply it (local) or `--remote` (hosted project).
