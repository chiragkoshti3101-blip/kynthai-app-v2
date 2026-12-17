# Schema reconciliation & single source of truth (H17)

Status: plan + registration SQL prepared in Batch D. **Nothing here has
been run against production.** Raj reviews and runs each step.

## Verified production state (read-only, 2026-12-16)

- `public._prisma_migrations`: 20 rows, all finished, latest
  `20271118000000_appointment_slot_exclusion`. The three `20271119*`
  migrations from PR #127 were applied via the Supabase Management API
  and are **not registered** — `prisma migrate deploy` would re-apply them.
- `supabase_migrations.schema_migrations`: 6 rows
  (`20261116052024`–`20261116060827`) whose version numbers do not match
  the `supabase/migrations/` file names. The 2026-12-16 RLS lockdown
  (`20261216120000_lock_down_rls`) and the `20261215*` pair are not
  registered.
- Schema sources in repo today: `prisma/migrations/` (24 with Batch D),
  `supabase/migrations/` (12), `src/supabase/migrations/` (4, legacy),
  root SQL (`schema-batch1.sql`, `schema-batch2.sql`,
  `schema-complete.sql`, `supabase-schema.sql`), plus
  `src/lib/database-models.json` generated from the Prisma schema.
  A blank database cannot be built from `prisma migrate deploy` alone
  (no baseline; RLS/RPC objects live in Supabase migrations).

## Step 1 — register what is already applied

Run `docs/platform/register-applied-migrations.sql` after confirming each
row against production (policies/grants for the Supabase pair). It only
inserts history rows; it changes no application schema.

## Step 2 — one canonical history per system

- **Prisma** owns application tables/columns: `prisma/schema.prisma` +
  `prisma/migrations/`. Every schema change lands as a Prisma migration
  in the same PR as the code, and `src/lib/database-models.json` is
  regenerated (`npm run build` does this; commit the result).
- **Supabase migrations** own only what Prisma cannot express: RLS
  lockdown/grants, RPC functions (`kynthai_atomic_create`, usage
  counters), storage policies. Rename either the 6 history rows or the
  files so versions match exactly (one reviewed UPDATE, or file renames
  in git — not both).
- **Delete/retire** `src/supabase/migrations/` and the root SQL files
  once Step 3 proves a blank build (deletion list in the Batch D PR;
  snapshot push cannot delete, so this needs `delete_file`/local git).

## Step 3 — baseline for blank databases

1. Spin up a throwaway Supabase/Postgres, apply in order:
   Supabase migrations (RLS/RPC) → `prisma migrate deploy`.
2. Diff the result against production (`prisma migrate diff
   --from-url <prod-readonly> --to-schema-datamodel prisma/schema.prisma`)
   and capture any drift as a new additive migration — never edit
   applied migrations.
3. If the historical chain cannot replay cleanly (future-dated names,
   out-of-band objects), squash to a single baseline migration generated
   from the current schema (`prisma migrate diff --from-empty
   --to-schema-datamodel ... --script`), mark it applied in production
   with `prisma migrate resolve --applied <baseline>`, and archive the
   old chain under `prisma/migrations-archive/` (not auto-applied).
4. CI already builds an isolated Supabase fixture; extend it to assert
   the blank-build path so the baseline cannot rot.

## Step 4 — production schema changes are manual + approved

`db-schema-sync.yml` currently syncs production schema on every push to
main. The Batch D workflow patch makes it `workflow_dispatch`-only,
dry-run by default, behind a GitHub Environment approval, printing the
diff before applying. Until that patch is applied, treat every merge to
main as a production schema change.

## Batch D migration

`20271120000000_bearer_token_hashes` (additive `*_hash` columns) must be
applied to production **before** deploying Batch D code, because the
REST adapter writes those columns by name. Register it in
`_prisma_migrations` the same way if applied via Management API.
