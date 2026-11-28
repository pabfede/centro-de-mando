#!/usr/bin/env node
// Checks a migration file against this project's conventions (see supabase/migrations/
// 20261118160554_init_notes_kanban.sql): every new public table gets RLS enabled and an
// ownership policy, unless explicitly marked as shared/not-user-owned.
const fs = require("fs");

const file = process.argv[2];
if (!file) {
  console.error("Usage: node validate-migration.js <path-to-migration.sql>");
  process.exit(2);
}

const sql = fs.readFileSync(file, "utf8");
const lower = sql.toLowerCase();
const warnings = [];
const errors = [];

const createTableRe = /create\s+table\s+public\.(\w+)/gi;
const tables = [...sql.matchAll(createTableRe)].map((m) => m[1]);

if (tables.length === 0) {
  warnings.push("No `create table public.<name>` statements found — if this migration only alters existing tables, ignore this.");
}

for (const table of tables) {
  const hasRls = new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security`, "i").test(sql);
  const hasPolicy = new RegExp(`create\\s+policy\\s+[^;]*on\\s+public\\.${table}`, "i").test(sql);
  const tableBlockMatch = sql.match(new RegExp(`create\\s+table\\s+public\\.${table}\\s*\\(([\\s\\S]*?)\\);`, "i"));
  const tableBody = tableBlockMatch ? tableBlockMatch[1] : "";
  const hasUserId = /user_id\s+uuid/i.test(tableBody);
  const hasUserIdFk = /user_id\s+uuid[^,]*references\s+auth\.users/i.test(tableBody);
  const hasUuidPk = /id\s+uuid\s+primary\s+key\s+default\s+gen_random_uuid\(\)/i.test(tableBody);
  const hasTimestamps = /created_at\s+timestamptz/i.test(tableBody) && /updated_at\s+timestamptz/i.test(tableBody);

  if (!hasUuidPk) warnings.push(`public.${table}: missing the project's standard \`id uuid primary key default gen_random_uuid()\` column.`);
  if (!hasTimestamps) warnings.push(`public.${table}: missing \`created_at\`/\`updated_at timestamptz\` columns.`);

  if (hasUserId) {
    if (!hasUserIdFk) errors.push(`public.${table}: has a user_id column but it doesn't reference auth.users(id) — check the FK.`);
    if (!hasRls) errors.push(`public.${table}: has user_id but row level security is not enabled.`);
    if (!hasPolicy) errors.push(`public.${table}: has user_id but no policy was found — add an ownership policy or confirm this table is intentionally shared.`);
  } else if (!hasRls || !hasPolicy) {
    warnings.push(`public.${table}: no user_id column and no RLS policy found — confirm this table is intentionally shared/public, not user-owned data left unprotected.`);
  }
}

for (const w of warnings) console.log(`WARNING: ${w}`);
for (const e of errors) console.log(`ERROR: ${e}`);

if (errors.length > 0) {
  console.log(`\n${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
console.log(`\nOK — ${warnings.length} warning(s), no errors.`);
