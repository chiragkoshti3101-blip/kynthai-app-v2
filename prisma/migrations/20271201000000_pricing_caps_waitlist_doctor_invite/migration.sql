-- Pricing fair-use caps + founding-family waitlist + doctor invite loop.
-- Raj-approved 2026-12-17. Idempotent. Apply manually BEFORE merging/
-- deploying the PR: paid AI/search/vision metering fails closed until
-- kynthai_reserve_monthly_usage exists. Do not auto-apply to production.

-- Founding-family waitlist fields on the existing newsletter table.
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "careContext" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "mainProblem" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "usState" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "consentAt" TIMESTAMP(3);
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmSource" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmMedium" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "utmCampaign" TEXT;
ALTER TABLE "newsletter_subscribers" ADD COLUMN IF NOT EXISTS "referralCode" TEXT;
CREATE INDEX IF NOT EXISTS "newsletter_subscribers_source_idx"
  ON "newsletter_subscribers"("source");

-- Shareable doctor invite slug (/dr/<slug>).
ALTER TABLE "doctor_profiles" ADD COLUMN IF NOT EXISTS "inviteSlug" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "doctor_profiles_inviteSlug_key"
  ON "doctor_profiles"("inviteSlug");

-- Atomic monthly fair-use reservation. Counters reuse free_tier_usage,
-- keyed by the user's local month start (America/New_York fallback),
-- feature in monthly_ai_chat/monthly_vision/monthly_ai_search/
-- monthly_sms_segments. Family pooling is resolved app-side to the
-- family owner account before calling.
CREATE OR REPLACE FUNCTION public.kynthai_reserve_monthly_usage(
  p_user_id text, p_feature text, p_limit integer, p_units integer DEFAULT 1)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  user_zone text;
  month_start timestamp;
  month_end timestamp;
  used integer;
BEGIN
  IF p_limit < 1 OR p_limit > 100000 THEN RAISE EXCEPTION 'Invalid monthly quota'; END IF;
  IF p_units < 1 OR p_units > 1000 THEN RAISE EXCEPTION 'Invalid usage units'; END IF;
  IF p_feature NOT IN ('monthly_ai_chat','monthly_vision','monthly_ai_search','monthly_sms_segments') THEN
    RAISE EXCEPTION 'Invalid monthly usage feature';
  END IF;
  IF p_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Unknown usage user';
  END IF;
  SELECT "timezone" INTO user_zone FROM public.users WHERE id = p_user_id;
  IF user_zone IS NULL OR NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = user_zone) THEN
    user_zone := 'America/New_York';
  END IF;
  month_start := (date_trunc('month', now() AT TIME ZONE user_zone) AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  month_end := ((date_trunc('month', now() AT TIME ZONE user_zone) + interval '1 month') AT TIME ZONE user_zone) AT TIME ZONE 'UTC';
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id || ':' || p_feature || ':' || month_start::text, 0));
  SELECT COALESCE(sum(count),0)::integer INTO used FROM public.free_tier_usage
    WHERE "userId"=p_user_id AND feature=p_feature AND date>=month_start AND date<month_end;
  IF used + p_units > p_limit THEN RETURN false; END IF;
  DELETE FROM public.free_tier_usage
    WHERE "userId"=p_user_id AND feature=p_feature AND date>=month_start AND date<month_end;
  INSERT INTO public.free_tier_usage(id,"userId",feature,date,count,"createdAt","updatedAt")
    VALUES(gen_random_uuid()::text,p_user_id,p_feature,month_start,used + p_units,now(),now());
  INSERT INTO public.free_tier_usage_audit(id,"userId",feature,action,count,"createdAt")
    VALUES(gen_random_uuid()::text,p_user_id,p_feature,p_feature,p_units,now());
  RETURN true;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON FUNCTION public.kynthai_reserve_monthly_usage(text,text,integer,integer) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.kynthai_reserve_monthly_usage(text,text,integer,integer) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.kynthai_reserve_monthly_usage(text,text,integer,integer) FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.kynthai_reserve_monthly_usage(text,text,integer,integer) FROM authenticated;
  END IF;
END;
$$;
