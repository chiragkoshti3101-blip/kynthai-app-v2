-- Prior onboarding and consent-gate flows bundled AI consent with mandatory
-- terms/health-data consent. Those AI flags are not reliable evidence of a
-- separate voluntary choice. Revoke them so users must actively opt in under
-- the optional AI-processing control before AI endpoints can process health data.
-- This repository's production database is managed outside Prisma Migrate, so
-- track this one-time data operation independently and make re-runs harmless.
BEGIN;

CREATE TABLE IF NOT EXISTS kynthai_data_migrations (
  migration_id TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM kynthai_data_migrations
    WHERE migration_id = '20261216000000_revoke_bundled_ai_consent'
  ) THEN
    UPDATE "users"
    SET "aiTrainingConsent" = false
    WHERE "aiTrainingConsent" = true;

    INSERT INTO kynthai_data_migrations (migration_id)
    VALUES ('20261216000000_revoke_bundled_ai_consent');
  END IF;
END $$;

COMMIT;
