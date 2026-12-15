-- Keep the existing GiST support objects and exclusion indexes intact.
-- Extension ownership can differ from application table ownership.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';
DO $extension$
BEGIN
  IF EXISTS (SELECT FROM pg_extension WHERE extname = 'btree_gist' AND extnamespace = 'public'::regnamespace AND extrelocatable)
     AND to_regnamespace('extensions') IS NOT NULL THEN
    ALTER EXTENSION btree_gist SET SCHEMA extensions;
  END IF;
END
$extension$;
COMMIT;
