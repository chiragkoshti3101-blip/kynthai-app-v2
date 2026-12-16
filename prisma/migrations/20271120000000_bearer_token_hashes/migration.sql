-- H4: bearer tokens at rest. Additive only; legacy plaintext columns stay
-- for dual-read until live tokens expire, then a follow-up migration can
-- drop them. Apply BEFORE deploying code that writes *_hash columns
-- (the REST adapter selects/writes columns named in database-models.json).
ALTER TABLE "lab_bookings" ADD COLUMN IF NOT EXISTS "shareToken_hash" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "lab_bookings_shareToken_hash_key"
  ON "lab_bookings" ("shareToken_hash");

ALTER TABLE "prescriptions" ADD COLUMN IF NOT EXISTS "inviteToken_hash" TEXT;
CREATE INDEX IF NOT EXISTS "prescriptions_inviteToken_hash_idx"
  ON "prescriptions" ("inviteToken_hash");

ALTER TABLE "family_members" ADD COLUMN IF NOT EXISTS "relationVerificationToken_hash" TEXT;
