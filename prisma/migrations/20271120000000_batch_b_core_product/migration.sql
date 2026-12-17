-- Batch B core product (audit H6/H7/H10/H13/H14, M2/M3/M4).
-- Idempotent: ADD COLUMN IF NOT EXISTS; backfills only fill NULLs.
-- Apply manually with approval; do not auto-apply to production.

-- H7: per-member (patient) timezone. Dose wall-clock times are interpreted
-- in the patient's zone, not the caretaker/owner's.
ALTER TABLE "family_members" ADD COLUMN IF NOT EXISTS "timezone" TEXT;

-- Backfill from the linked account first (the patient's own zone)...
UPDATE "family_members" AS fm
SET "timezone" = u."timezone"
FROM "users" AS u
WHERE fm."timezone" IS NULL
  AND fm."userId" = u."id"
  AND u."timezone" IS NOT NULL;

-- ...then from the family owner for unlinked managed profiles.
UPDATE "family_members" AS fm
SET "timezone" = owner."timezone"
FROM "families" AS f
JOIN "users" AS owner ON owner."id" = f."ownerId"
WHERE fm."timezone" IS NULL
  AND fm."familyId" = f."id"
  AND owner."timezone" IS NOT NULL;

-- M2: basic snooze. The dose stays 'pending'; delivery and missed-dose
-- escalation wait until snoozedUntil.
ALTER TABLE "reminders" ADD COLUMN IF NOT EXISTS "snoozedUntil" TIMESTAMP(3);

-- H13: SOS acknowledgement + one unacknowledged re-alert.
ALTER TABLE "emergency_alerts" ADD COLUMN IF NOT EXISTS "acknowledgedAt" TIMESTAMP(3);
ALTER TABLE "emergency_alerts" ADD COLUMN IF NOT EXISTS "acknowledgedById" TEXT;
ALTER TABLE "emergency_alerts" ADD COLUMN IF NOT EXISTS "reAlertedAt" TIMESTAMP(3);

-- M3: free-tier AI quota resets at the user's local midnight, not UTC
-- midnight (evening US time). free_tier_usage.date is keyed by the local
-- day start expressed as a UTC timestamp, matching localDayStart() in
-- src/lib/free-tier-guard.ts. Users without a stored zone fall back to
-- America/New_York. Invalid stored zones also fall back instead of
-- raising inside the counter.
CREATE OR REPLACE FUNCTION public.kynthai_record_usage(p_user_id text, p_feature text, p_action text)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  user_zone text;
  day_start timestamp;
  day_end timestamp;
  result_count integer;
BEGIN
  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Unknown usage user';
  END IF;
  IF NOT ((p_feature='add_medication' AND p_action='medicine_add') OR (p_feature='ai_chat' AND p_action='ai_chat') OR (p_feature='prescription_scan' AND p_action='prescription_scan')) THEN
    RAISE EXCEPTION 'Invalid usage feature/action';
  END IF;
  SELECT "timezone" INTO user_zone FROM public.users WHERE id = p_user_id;
  IF user_zone IS NULL OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = user_zone) THEN
    user_zone := 'America/New_York';
  END IF;
  day_start := (date_trunc('day', now() AT TIME ZONE user_zone) AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  day_end := ((date_trunc('day', now() AT TIME ZONE user_zone) + interval '1 day') AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id || ':' || p_feature || ':' || day_start::text, 0));
  SELECT COALESCE(sum(count),0)::integer + 1 INTO result_count FROM public.free_tier_usage
    WHERE "userId"=p_user_id AND feature=p_feature AND date>=day_start AND date<day_end;
  DELETE FROM public.free_tier_usage WHERE "userId"=p_user_id AND feature=p_feature AND date>=day_start AND date<day_end;
  INSERT INTO public.free_tier_usage(id,"userId",feature,date,count,"createdAt","updatedAt")
    VALUES(gen_random_uuid()::text,p_user_id,p_feature,day_start,result_count,now(),now());
  INSERT INTO public.free_tier_usage_audit(id,"userId",feature,action,count,"createdAt")
    VALUES(gen_random_uuid()::text,p_user_id,p_feature,p_action,1,now());
  RETURN result_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.kynthai_reserve_ai_usage(p_user_id text, p_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE
  user_zone text;
  day_start timestamp;
  day_end timestamp;
  used integer;
BEGIN
  IF p_limit < 1 OR p_limit > 100 THEN RAISE EXCEPTION 'Invalid AI quota'; END IF;
  SELECT "timezone" INTO user_zone FROM public.users WHERE id = p_user_id;
  IF user_zone IS NULL OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = user_zone) THEN
    user_zone := 'America/New_York';
  END IF;
  day_start := (date_trunc('day', now() AT TIME ZONE user_zone) AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  day_end := ((date_trunc('day', now() AT TIME ZONE user_zone) + interval '1 day') AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id || ':ai_chat:' || day_start::text,0));
  SELECT COALESCE(sum(count),0)::integer INTO used FROM public.free_tier_usage
    WHERE "userId"=p_user_id AND feature='ai_chat' AND date>=day_start AND date<day_end;
  IF used >= p_limit THEN RETURN false; END IF;
  PERFORM public.kynthai_record_usage(p_user_id,'ai_chat','ai_chat');
  RETURN true;
END;
$$;

-- Grants only where the Supabase roles exist (no-op on a plain Postgres).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON FUNCTION public.kynthai_record_usage(text,text,text) FROM PUBLIC;
    REVOKE ALL ON FUNCTION public.kynthai_reserve_ai_usage(text,integer) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.kynthai_record_usage(text,text,text) TO service_role;
    GRANT EXECUTE ON FUNCTION public.kynthai_reserve_ai_usage(text,integer) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.kynthai_record_usage(text,text,text) FROM anon;
    REVOKE ALL ON FUNCTION public.kynthai_reserve_ai_usage(text,integer) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.kynthai_record_usage(text,text,text) FROM authenticated;
    REVOKE ALL ON FUNCTION public.kynthai_reserve_ai_usage(text,integer) FROM authenticated;
  END IF;
END;
$$;
