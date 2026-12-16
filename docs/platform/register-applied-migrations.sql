-- H17 schema reconciliation — REGISTER ONLY. Do not run blindly.
--
-- Context (verified read-only against production 2026-12-16):
--   * public._prisma_migrations contains the 20 Prisma migrations up to
--     20271118000000_appointment_slot_exclusion, all finished.
--   * The three 20271119* Prisma migrations (PR #127) were applied to
--     production through the Supabase Management API, so Prisma does not
--     know about them. A future `prisma migrate deploy` would try to
--     re-apply them and fail (or worse, partially re-run).
--   * supabase_migrations.schema_migrations contains only 6 rows
--     (20261116052024..20261116060827, with timestamps that do not match
--     the file names in supabase/migrations/). The RLS lockdown and other
--     Management-API-applied Supabase migrations are not registered.
--
-- This file registers what is already applied. It changes NO application
-- schema. Review each row against production before running, in a
-- transaction, with a backup. Checksums are sha256 of the migration.sql
-- files as committed (Prisma's checksum format).
--
-- After running, verify:
--   SELECT migration_name FROM public._prisma_migrations ORDER BY started_at;
--   SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version;
-- and `prisma migrate status` against a staging copy should report the
-- database schema as up to date (plus any genuinely new migrations).

BEGIN;

-- ── Prisma: register the three Management-API-applied migrations ──────────
INSERT INTO public._prisma_migrations
  (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
VALUES
  (gen_random_uuid()::text,
   'ebbafac6df72115be179c36c8757f188580425f9daa8ff6a2699abd8485dccd0',
   now(), '20271119000000_backfill_medication_owner', NULL, NULL, now(), 1),
  (gen_random_uuid()::text,
   '7cebc54444b509fe51949f54952d3a59305c82e65807fcbc35afb8938cc9950e',
   now(), '20271119000000_doctor_patient_consent', NULL, NULL, now(), 1),
  (gen_random_uuid()::text,
   '94c9155f9ceacc4a1ddec2b066808f3b03185a5602e4443cf96390d6e0d08744',
   now(), '20271119000001_add_medication_schedule', NULL, NULL, now(), 1)
ON CONFLICT (id) DO NOTHING;

-- Guard: refuse to register twice under a different id.
-- (If this raises, the rows already exist — inspect before proceeding.)
DO $$
BEGIN
  IF (SELECT count(*) FROM public._prisma_migrations
      WHERE migration_name LIKE '20271119%') <> 3 THEN
    RAISE EXCEPTION 'Expected exactly 3 registered 20271119* migrations';
  END IF;
END $$;

-- ── Supabase: register Management-API-applied migrations ──────────────────
-- Versions use the file-name timestamps. NOTE: the 6 pre-existing rows use
-- different version numbers for the same logical migrations
-- (e.g. 20261116052024 atomic_clinical_writes vs file 20261116050000).
-- Do NOT insert duplicates for those six; only register the missing ones.
-- Confirm each of these is actually applied in production first
-- (20261216120000_lock_down_rls was applied 2026-12-16 per the RLS
-- lockdown verification; the 20261215* pair and the early RLS files must
-- be confirmed against live policies/grants before registering).
INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES
  ('20261215043000', 'restrict_application_writes'),
  ('20261215043100', 'isolate_booking_extension'),
  ('20261216120000', 'lock_down_rls')
ON CONFLICT (version) DO NOTHING;

COMMIT;

-- Deliberately NOT registered here (confirm applied state first, then add):
--   20260101_initial_schema, 20261108_comprehensive_rls,
--   20261113_rls_internal_tables, 20261116053000_server_role_public_access,
--   20261116060000_notification_storage, 20261116061000_atomic_usage_counter,
--   20261116070000_family_owner_membership, 20261116071000_atomic_ai_quota
-- (the last five overlap the 6 existing history rows under different
-- version numbers; reconcile by renaming history rows to file versions in
-- a separate reviewed step, or adopt the history versions as canonical and
-- rename the files — pick one, see docs/platform/schema-reconciliation.md).
