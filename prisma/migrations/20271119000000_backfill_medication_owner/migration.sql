-- C4: medications created via POST /api/family/members/[id] were stored with
-- "userId" NULL, so the missed-dose follow-up sweep (which loads meds by
-- owner) never escalated them. Creation now sets the family owner; this
-- backfills legacy rows from family_members -> families."ownerId".
-- Idempotent: only NULL owners are filled, so re-running is a no-op.
-- Rows with neither "userId" nor "familyMemberId" have no resolvable owner
-- and are left untouched (count them before/after with:
--   SELECT count(*) FROM medications
--   WHERE "userId" IS NULL AND "familyMemberId" IS NULL;)

UPDATE "medications" AS m
SET "userId" = f."ownerId"
FROM "family_members" AS fm
JOIN "families" AS f ON f."id" = fm."familyId"
WHERE m."userId" IS NULL
  AND m."familyMemberId" = fm."id"
  AND f."deletedAt" IS NULL;
