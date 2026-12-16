-- =============================================================================
-- Lock down public-schema access: deny browser-side roles entirely (audit C1)
-- =============================================================================
-- Why: 20261108_comprehensive_rls.sql created permissive policies, including
-- FOR ALL participant policies and public SELECT policies USING (true) on
-- doctor_profiles / lab_profiles. Combined with Supabase default grants, any
-- holder of the anon key, and any Supabase-Auth-authenticated user, could use
-- PostgREST directly and bypass the Next.js API layer: for example setting
-- verified=true on their own doctor/lab profile (the UPDATE policies have no
-- column restriction and no WITH CHECK) or inserting themselves into any
-- family via family_members. 20261215043000 only restricted writes on
-- users / audit_logs, leaving the rest exposed.
--
-- Design: the application never reads or writes public tables from the
-- browser. Server code uses the service role (src/lib/supabase-db.ts,
-- src/lib/db.ts, src/lib/storage.ts) or Prisma as the table owner, and
-- authorisation is enforced in the API routes. So the correct posture is
-- default-deny at the database layer:
--   * RLS enabled on every public table, with NO policies at all
--   * no table, sequence, function, column, or schema privileges for the
--     PUBLIC pseudo-role or the anon / authenticated roles
--   * default privileges revoked so future tables, sequences, functions and
--     types created in public do not silently re-grant client access
-- Nothing is granted back to any client role. The only GRANTs below re-assert
-- the pre-existing server access from 20261116053000_server_role_public_access
-- so this migration cannot lock the server adapter out if that migration was
-- skipped in some environment. The service role has BYPASSRLS and the table
-- owner is unaffected, so server-side access keeps working.
--
-- Deliberately NOT done here:
--   * FORCE ROW LEVEL SECURITY is not set. Forcing RLS would subject the
--     table owner (Prisma direct connections) to RLS, and with no policies
--     that would deny the application itself.
--   * The storage schema is untouched. Buckets created in
--     20260101_initial_schema.sql are private (public = false) and the app
--     accesses storage with the service role, but storage.objects policies
--     (see src/supabase/migrations/001_initial_schema.sql, which is outside
--     this migration path and may or may not be applied in production) must
--     be audited separately. See docs/security/rls-lockdown-verification.md.
--   * The auth schema is untouched. Supabase Auth (GoTrue) still needs the
--     anon / authenticated roles for sign-in endpoints. Those roles simply
--     have no access to application data in public any more.
--
-- Idempotent: safe to re-run. Every step is a no-op once applied, and the
-- postconditions at the end fail the transaction (rolling everything back)
-- if any client access survives, for example through membership in another
-- role that still holds grants.
-- =============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- -----------------------------------------------------------------------------
-- 0. Preflight: fail closed before changing anything if the server path is
--    not in the expected state, instead of locking the app out.
-- -----------------------------------------------------------------------------
DO $preflight$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    RAISE EXCEPTION 'Expected Supabase roles anon/authenticated are missing';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_roles
                   WHERE rolname = 'service_role' AND rolbypassrls) THEN
      RAISE EXCEPTION 'service_role must have BYPASSRLS before RLS lockdown';
    END IF;
    IF to_regclass('public.users') IS NOT NULL
       AND (NOT has_table_privilege('service_role', 'public.users', 'SELECT')
         OR NOT has_table_privilege('service_role', 'public.users', 'INSERT')
         OR NOT has_table_privilege('service_role', 'public.users', 'UPDATE')
         OR NOT has_table_privilege('service_role', 'public.users', 'DELETE')) THEN
      RAISE EXCEPTION 'service_role is missing DML grants on public.users';
    END IF;
  ELSE
    RAISE WARNING 'service_role role not found, server REST adapter cannot be verified';
  END IF;
END
$preflight$;

-- -----------------------------------------------------------------------------
-- 1. Preserve server access explicitly (mirrors 20261116053000). This must
--    happen before revoking PUBLIC schema usage below, in case service_role
--    was relying on inherited PUBLIC usage in some environment.
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Enable RLS on every table in public, including tables added by Prisma
--    or future migrations that never received RLS.
-- -----------------------------------------------------------------------------
DO $enable_rls$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END
$enable_rls$;

-- -----------------------------------------------------------------------------
-- 3. Drop every existing policy on public tables. With RLS enabled and no
--    policies, non-owner roles without BYPASSRLS are denied by default.
--    This removes the FOR ALL participant policies and the public
--    USING (true) provider directory policies from 20261108.
-- -----------------------------------------------------------------------------
DO $drop_policies$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I',
                   pol.policyname, pol.tablename);
  END LOOP;
END
$drop_policies$;

-- -----------------------------------------------------------------------------
-- 4. Revoke all client privileges in public. PUBLIC must be included:
--    anon and authenticated inherit anything granted to PUBLIC.
--    ALL TABLES also covers views, materialized views and foreign tables,
--    which PostgREST would otherwise expose with owner rights.
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Column-level grants are revoked explicitly as well, so no per-column
-- SELECT/UPDATE grant can survive the table-level revoke above.
DO $revoke_columns$
DECLARE
  col record;
BEGIN
  FOR col IN
    SELECT c.relname AS tbl, a.attname AS att
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attacl IS NOT NULL
  LOOP
    EXECUTE format('REVOKE ALL (%I) ON TABLE public.%I FROM PUBLIC, anon, authenticated',
                   col.att, col.tbl);
  END LOOP;
END
$revoke_columns$;

-- Without schema USAGE, client roles cannot even resolve public objects
-- through PostgREST. service_role keeps its explicit USAGE grant from step 1.
REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. Default privileges: stop future objects in public from re-granting
--    client access. Supabase ships default ACLs that grant anon and
--    authenticated access to new public tables, which is how tables created
--    by Prisma migrations became PostgREST-readable in the first place.
-- -----------------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TYPES FROM PUBLIC, anon, authenticated;

-- Default privileges only apply to objects created by a specific role, so
-- also clear the defaults recorded for the other roles that create objects
-- in a Supabase project. The migration runner may not be a member of
-- supabase_admin, in which case that part is skipped with a warning and
-- must be checked manually (see the verification doc).
DO $default_privileges$
DECLARE
  creator text;
  objtype text;
BEGIN
  FOREACH creator IN ARRAY ARRAY[current_user::text, 'postgres', 'supabase_admin']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = creator) THEN
      FOREACH objtype IN ARRAY ARRAY['TABLES', 'SEQUENCES', 'FUNCTIONS', 'TYPES']
      LOOP
        BEGIN
          EXECUTE format(
            'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public '
            'REVOKE ALL ON %s FROM PUBLIC, anon, authenticated',
            creator, objtype);
        EXCEPTION WHEN insufficient_privilege OR undefined_object THEN
          RAISE WARNING 'Could not alter default privileges for role % on %, check pg_default_acl manually',
            creator, objtype;
        END;
      END LOOP;
    END IF;
  END LOOP;
END
$default_privileges$;

-- -----------------------------------------------------------------------------
-- 6. Postconditions: abort and roll back if any client access remains.
--    has_*_privilege accounts for PUBLIC inheritance and role membership,
--    so this also catches grants held indirectly through another role.
-- -----------------------------------------------------------------------------
DO $postconditions$
DECLARE
  bad text;
BEGIN
  SELECT string_agg(format('%s.%s', tablename, policyname), ', ')
    INTO bad
    FROM pg_policies WHERE schemaname = 'public';
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Policies still exist in public: %', bad;
  END IF;

  SELECT string_agg(c.relname, ', ')
    INTO bad
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND NOT c.relrowsecurity;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'RLS still disabled on public tables: %', bad;
  END IF;

  SELECT string_agg(DISTINCT c.relname, ', ')
    INTO bad
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND (has_table_privilege('anon', c.oid,
             'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_table_privilege('authenticated', c.oid,
             'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'));
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Client roles still hold table privileges in public: %', bad;
  END IF;

  SELECT string_agg(DISTINCT c.relname, ', ')
    INTO bad
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
      AND (has_sequence_privilege('anon', c.oid, 'USAGE,SELECT,UPDATE')
        OR has_sequence_privilege('authenticated', c.oid, 'USAGE,SELECT,UPDATE'));
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Client roles still hold sequence privileges in public: %', bad;
  END IF;

  SELECT string_agg(DISTINCT p.proname, ', ')
    INTO bad
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p', 'a', 'w')
      AND (has_function_privilege('anon', p.oid, 'EXECUTE')
        OR has_function_privilege('authenticated', p.oid, 'EXECUTE'));
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Client roles still hold function EXECUTE in public: %', bad;
  END IF;

  SELECT string_agg(DISTINCT format('%s.%s', c.relname, a.attname), ', ')
    INTO bad
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(a.attacl) AS acl
    WHERE n.nspname = 'public'
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND acl.grantee IN (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid);
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Client roles still hold column privileges in public: %', bad;
  END IF;

  IF has_schema_privilege('anon', 'public', 'USAGE')
     OR has_schema_privilege('authenticated', 'public', 'USAGE') THEN
    RAISE EXCEPTION 'Client roles still hold USAGE on schema public';
  END IF;
END
$postconditions$;

-- Make PostgREST drop its cached schema so the revocation takes effect
-- immediately instead of at the next schema reload.
NOTIFY pgrst, 'reload schema';

COMMIT;
