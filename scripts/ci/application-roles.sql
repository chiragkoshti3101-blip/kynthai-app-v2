-- Fixture only. Existing roles and Storage functions come from Supabase local.
-- The invoking workflow checks the API origin and the psql URL before running.
CREATE TABLE public._prisma_migrations (id text);
CREATE POLICY users_insert_own ON public.users FOR INSERT TO anon WITH CHECK (false);
CREATE POLICY users_insert_authenticated ON public.users FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY audit_logs_insert_service ON public.audit_logs FOR INSERT WITH CHECK (false);
CREATE POLICY "medicine-images_public" ON storage.objects FOR SELECT USING (false);
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
CREATE TEMP TABLE sample_booking (slot text, period tsrange, EXCLUDE USING gist (slot WITH =, period WITH &&));
INSERT INTO sample_booking VALUES ('sample', tsrange('2026-01-01','2026-01-02'));

\ir ../../supabase/migrations/20261215043000_restrict_application_writes.sql
\ir ../../supabase/migrations/20261215043000_restrict_application_writes.sql

DO $test$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname IN ('anon','authenticated')
    AND has_table_privilege(rolname,'public._prisma_migrations','SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))
    OR EXISTS (SELECT FROM pg_class WHERE oid IN ('public._prisma_migrations'::regclass,'public.users'::regclass,'public.audit_logs'::regclass) AND NOT relrowsecurity)
    OR EXISTS (SELECT FROM pg_extension WHERE extname = 'btree_gist' AND extnamespace = 'public'::regnamespace)
    OR (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND policyname IN ('users_insert_own','users_insert_authenticated','audit_logs_insert_service') AND roles = ARRAY['service_role']::name[]) <> 3
    OR NOT EXISTS (SELECT FROM pg_policies WHERE schemaname = 'storage' AND policyname = 'medicine-images_public' AND roles = ARRAY['authenticated']::name[] AND qual LIKE '%foldername%')
  THEN RAISE EXCEPTION 'Role checks failed'; END IF;
  BEGIN
    INSERT INTO sample_booking VALUES ('sample', tsrange('2026-01-01','2026-01-03'));
    RAISE EXCEPTION 'Booking exclusion lost';
  EXCEPTION WHEN exclusion_violation THEN NULL;
  END;
END
$test$;
