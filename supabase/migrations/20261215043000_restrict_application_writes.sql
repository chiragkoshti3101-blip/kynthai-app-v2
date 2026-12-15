-- The app's sign-up, profile sync and audit logger write through the server
-- adapter. Restrict client roles without removing existing scoped SELECTs.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '12s';
DO $guards$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role' AND rolbypassrls)
     OR NOT has_table_privilege('service_role', 'public.users', 'INSERT')
     OR NOT has_table_privilege('service_role', 'public.audit_logs', 'INSERT') THEN
    RAISE EXCEPTION 'Expected server adapter permissions are missing';
  END IF;
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public._prisma_migrations FROM PUBLIC, anon, authenticated;
  END IF;
  ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.users, public.audit_logs FROM PUBLIC, anon, authenticated;
  IF EXISTS (SELECT FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'users_insert_own' AND cmd = 'INSERT') THEN
    ALTER POLICY users_insert_own ON public.users TO service_role WITH CHECK (current_user = 'service_role');
  END IF;
  IF EXISTS (SELECT FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'users_insert_authenticated' AND cmd = 'INSERT') THEN
    ALTER POLICY users_insert_authenticated ON public.users TO service_role WITH CHECK (current_user = 'service_role');
  END IF;
  IF EXISTS (SELECT FROM pg_policies WHERE schemaname = 'public' AND tablename = 'audit_logs' AND policyname = 'audit_logs_insert_service' AND cmd = 'INSERT') THEN
    ALTER POLICY audit_logs_insert_service ON public.audit_logs TO service_role WITH CHECK (current_user = 'service_role');
  END IF;
  IF EXISTS (SELECT FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'medicine-images_public' AND cmd = 'SELECT') THEN
    ALTER POLICY "medicine-images_public" ON storage.objects TO authenticated USING (bucket_id = 'medicine-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
  END IF;
  IF EXISTS (SELECT FROM pg_extension WHERE extname = 'btree_gist' AND extnamespace = 'public'::regnamespace AND extrelocatable)
     AND to_regnamespace('extensions') IS NOT NULL THEN
    ALTER EXTENSION btree_gist SET SCHEMA extensions;
  END IF;
  IF EXISTS (SELECT FROM pg_roles r CROSS JOIN (VALUES ('public.users'), ('public.audit_logs')) AS t(tbl)
    WHERE r.rolname IN ('anon', 'authenticated') AND has_table_privilege(r.rolname, t.tbl, 'INSERT,UPDATE,DELETE,TRUNCATE')) THEN
    RAISE EXCEPTION 'Unexpected inherited client write grants';
  END IF;
END
$guards$;
COMMIT;
