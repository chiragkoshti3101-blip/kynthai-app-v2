# RLS lockdown — verification and production apply runbook

Migration: `supabase/migrations/20261216120000_lock_down_rls.sql`
Audit finding: C1 (Supabase RLS `FOR ALL` policies allow self-verification as
doctor/lab and joining any family)

> **Status: not applied to production.** This document is the runbook for
> applying and verifying it. Nothing here has been run against the production
> project yet, and whether the vulnerable policies/grants are live in
> production is still unverified — check that first (step 1 below).

## Why

`supabase/migrations/20261108_comprehensive_rls.sql` created permissive RLS
policies on the application tables, including:

- `doctor_profiles_update_own` / `lab_profiles_update_own` — `FOR UPDATE`
  with only `auth.uid()::text = user_id`, no column restriction and no
  `WITH CHECK`. An authenticated user could set `verified = true` on their
  own provider profile through PostgREST, bypassing the Next.js API.
- `family_members_access` and other `FOR ALL` participant policies — an
  authenticated user could insert themselves into any family as an accepted
  caretaker, and tamper with their own prescriptions, payments and bookings.
- `doctor_profiles_select_public` / `lab_profiles_select_public` —
  `FOR SELECT USING (true)`, exposing **all columns** of every provider row
  (including encrypted SSN/tax/license fields and plaintext fields) to anyone
  holding the anon key that ships in the browser bundle.

The later migration `20261215043000_restrict_application_writes.sql` only
revoked client writes on `users` and `audit_logs`. Everything else stayed
exposed, and Supabase default privileges keep granting `anon` /
`authenticated` access to newly created `public` tables.

The application does not need any of this access: server code talks to the
database with the service role (`src/lib/supabase-db.ts`, `src/lib/db.ts`,
`src/lib/storage.ts`) or Prisma as the table owner, and authorisation is
enforced in the API routes. The anon-key Supabase client
(`src/lib/supabase/client.ts`) is not used for table reads/writes, and there
is no Realtime or client-side RPC usage in `src`. So the fix is default-deny
at the database layer rather than writing narrower policies:

1. RLS enabled on **every** table in `public` (dynamic, via `pg_tables`).
2. **All** policies on `public` tables dropped (dynamic, via `pg_policies`).
   RLS with no policies denies every non-owner role without `BYPASSRLS`.
3. All privileges on all tables (incl. views/materialized/foreign tables),
   sequences, functions/procedures/routines, and any column-level grants in
   `public` revoked from `PUBLIC`, `anon` and `authenticated`, plus `USAGE`
   on the `public` schema itself. `PUBLIC` matters: client roles inherit
   anything granted to it.
4. Default privileges revoked for tables/sequences/functions/types in
   `public`, for the migration runner and (where permitted) `postgres` and
   `supabase_admin`, so future tables do not silently re-grant client access.
5. Nothing granted back to client roles. The only `GRANT`s re-assert the
   pre-existing server access from
   `20261116053000_server_role_public_access.sql` (`service_role` schema
   usage, table DML, sequence usage) so the server adapter cannot be locked
   out. `service_role` has `BYPASSRLS` and the table owner is unaffected, so
   server-side access keeps working.
6. Postconditions inside the same transaction abort and roll back if any
   policy, disabled-RLS table, or client privilege survives (including via
   role membership). `NOTIFY pgrst, 'reload schema'` makes PostgREST drop its
   cached schema immediately.

Deliberately not done:

- **No `FORCE ROW LEVEL SECURITY`.** Forcing RLS would subject the table
  owner (Prisma direct connections) to RLS; with no policies that would deny
  the application itself.
- **Storage schema untouched** (see "Storage follow-up" below).
- **Auth schema untouched.** Supabase Auth still needs the `anon` /
  `authenticated` roles for sign-in; they just have no access to `public`
  application data any more.

Known side effect to confirm before applying: `src/lib/fraud-guard.ts` falls
back to the anon key for its enrollment-gate REST reads if
`SUPABASE_SERVICE_ROLE_KEY` is unset. After this migration that fallback
returns errors and the gate fails open (it already does on any fetch error).
Make sure the service-role key is set in production so the gate keeps
working; removing the anon fallback in code is a separate change.

## Production apply order

Apply in exactly this order. Do not skip the snapshot — it is the only
rollback material.

1. **Check current production state first.** Run the verification queries in
   the next section against production *before* applying anything and record
   the results. This answers the audit's open question of whether the
   `20261108` policies and client grants are actually live. If they are,
   treat the exposure window as real (see "If exposure is confirmed").
2. **Snapshot policies and grants** (save the output somewhere durable,
   outside the repo):
   ```sql
   SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
   FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;

   SELECT c.relname, c.relacl
   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relacl IS NOT NULL ORDER BY c.relname;

   SELECT defaclrole::regrole AS creator,
          defaclnamespace::regnamespace AS schema,
          defaclobjtype, defaclacl
   FROM pg_default_acl
   WHERE defaclnamespace = 'public'::regnamespace;
   ```
3. **Confirm prerequisites:**
   - `SUPABASE_SERVICE_ROLE_KEY` is set in the production server environment
     (the app and the fraud gate depend on it; see above).
   - `service_role` has `BYPASSRLS` and DML on `public.users` (the migration
     checks this and aborts if not).
   - No client feature depends on direct PostgREST/Realtime access with the
     anon key or a user JWT (none found in `src` at audit time).
4. **Apply pending migrations in timestamp order**, ending with the lockdown.
   In particular `20261116053000_server_role_public_access.sql` and the two
   `20261215*` migrations must be applied before
   `20261216120000_lock_down_rls.sql`. Use the normal Supabase migration
   pipeline (`supabase db push` against the linked project, or paste the file
   into the SQL editor as `postgres`). Apply during a low-traffic window:
   the migration takes brief metadata locks on every `public` table, with
   `lock_timeout = '5s'`. If it aborts on a lock timeout, nothing was changed
   (single transaction) — retry in a quieter window.
5. **Watch for warnings** about default privileges for `supabase_admin`. If
   the migration runner is not a member of that role, its default ACLs could
   not be cleared; check `pg_default_acl` (query below) and clear any
   remaining client grants via the Supabase dashboard / a privileged role.
6. **Verify** with the SQL queries and smoke checks below.
7. **App smoke test** through the real UI/API: sign in, view/add/edit a
   medication, view family members, open the doctor directory, trigger a
   reminder path. All of these go through the service role and must be
   unaffected.

## Verification SQL

Run as `postgres` in the Supabase SQL editor (or any admin connection).
Every query below must return **zero rows** after the migration.

```sql
-- 1. No policies remain on public tables
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public';

-- 2. RLS enabled on every public table (returns only violations)
SELECT c.relname
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND NOT c.relrowsecurity;

-- 3. No table grants for client roles
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC');

-- 4. No column-level grants for client roles
SELECT grantee, table_name, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated', 'PUBLIC');

-- 5. Effective privileges, accounting for PUBLIC inheritance and role
--    membership (returns only violations)
SELECT c.relname
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  AND (has_table_privilege('anon', c.oid,
         'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    OR has_table_privilege('authenticated', c.oid,
         'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'));

SELECT p.proname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prokind IN ('f', 'p', 'a', 'w')
  AND (has_function_privilege('anon', p.oid, 'EXECUTE')
    OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));

SELECT has_schema_privilege('anon', 'public', 'USAGE')          AS anon_usage,
       has_schema_privilege('authenticated', 'public', 'USAGE') AS auth_usage;
-- Expected: false / false

-- 6. Default ACLs must not re-grant client access to future objects.
--    Inspect defaclacl: an entry starting with "=" is PUBLIC, entries
--    starting "anon=" / "authenticated=" are client grants. Neither may
--    appear for the public schema. service_role/postgres entries are fine.
SELECT defaclrole::regrole AS creator,
       defaclnamespace::regnamespace AS schema,
       defaclobjtype, defaclacl
FROM pg_default_acl
WHERE defaclnamespace = 'public'::regnamespace;

-- 7. Server path still intact
SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname = 'service_role';
-- Expected: service_role / true
SELECT has_table_privilege('service_role', 'public.users', 'SELECT') AS sel,
       has_table_privilege('service_role', 'public.users', 'INSERT') AS ins,
       has_table_privilege('service_role', 'public.users', 'UPDATE') AS upd,
       has_table_privilege('service_role', 'public.users', 'DELETE') AS del;
-- Expected: true / true / true / true
```

## PostgREST smoke checks

Use placeholders from the Supabase dashboard; do not paste real keys into
shell history, tickets, or this repo. `$SUPABASE_URL` is the project URL,
`$ANON_KEY` the public anon/publishable key, `$USER_JWT` an access token for
a throwaway test account.

```bash
# Anon read of the formerly public provider directory — must NOT return rows.
curl -s -i "$SUPABASE_URL/rest/v1/doctor_profiles?select=id,verified" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY"
# Expected: 401/403/404 with a permission/schema error, never a JSON array
# of provider rows.

# Authenticated self-verification attempt — must be denied.
curl -s -i -X PATCH "$SUPABASE_URL/rest/v1/doctor_profiles?user_id=eq.<test-user-id>" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $USER_JWT" \
  -H "Content-Type: application/json" \
  -d '{"verified": true}'
# Expected: 401/403/404 permission error. Then confirm via the app/admin
# that the test profile is still unverified.

# Authenticated family join attempt — must be denied.
curl -s -i -X POST "$SUPABASE_URL/rest/v1/family_members" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $USER_JWT" \
  -H "Content-Type: application/json" \
  -d '{"familyId": "<any-family-id>", "userId": "<test-user-id>", "role": "caretaker", "inviteStatus": "accepted"}'
# Expected: 401/403/404 permission error, and no row created.

# RPC surface — server-only functions must not be callable by clients.
curl -s -i -X POST "$SUPABASE_URL/rest/v1/rpc/kynthai_atomic_create" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" \
  -H "Content-Type: application/json" -d '{"records": []}'
# Expected: 401/403/404 permission error.

# OpenAPI surface — public tables must not be listed for anon.
curl -s "$SUPABASE_URL/rest/v1/" -H "apikey: $ANON_KEY" | head -c 500
# Expected: no application table definitions (empty/error response).
```

Do **not** smoke-test with the service-role key from a workstation shell; it
bypasses RLS by design. Verify the server path through the application
itself (step 7 of the apply order).

## Rollback warning

There is intentionally **no down migration**. Rolling back means restoring
the snapshot from step 2 of the apply order — recreating the dropped
policies and client grants — which reopens audit finding C1 in full
(self-verification, family injection, public provider rows). Only do that
as an emergency measure if the application is down and the cause is proven
to be this migration, and treat it as a security incident with a fix-forward
plan.

Prefer fixing forward: if some server path breaks, the cause is almost
certainly a missing `service_role` grant, which can be added narrowly
(`GRANT ... TO service_role`) without restoring any client access. If a
future feature genuinely needs browser-side Supabase access, add a narrow,
column-scoped policy with an explicit `WITH CHECK` for that one table and
review it as a security change — do not restore the `20261108` policy set.

Note the migration is idempotent and transactional: re-running it is a
no-op, and a failed run changes nothing.

## Storage follow-up (not covered by this migration)

The migration only touches the `public` schema. Before closing C1, also
verify storage in production:

```sql
SELECT id, name, public FROM storage.buckets;
-- Expected: medical-documents / prescriptions / lab-results all public=false

SELECT tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'storage';
```

`src/supabase/migrations/001_initial_schema.sql` (outside the
`supabase/migrations` path, so possibly never applied) defines
`storage.objects` policies letting authenticated users upload and view their
own files. The app accesses storage with the service role
(`src/lib/storage.ts`, `src/lib/health-files.ts`), so if those policies exist
in production they are unnecessary attack surface and should be dropped in a
separate, reviewed migration. Whether they exist in production is
unverified.

## If exposure is confirmed

If the pre-apply check (step 1) shows the `20261108` policies and client
grants were live in production, additionally:

- Audit `doctor_profiles` / `lab_profiles` rows with `verified = true` for
  providers who were never manually verified, and `family_members` rows
  whose `inviteStatus = 'accepted'` without a corresponding invite flow.
- Check Supabase Auth sign-up settings: if direct sign-up was open, anyone
  could obtain an authenticated role.
- Review PostgREST/API logs for direct `rest/v1` calls from non-server IPs,
  especially `PATCH` on provider profiles and `POST` on `family_members`.
