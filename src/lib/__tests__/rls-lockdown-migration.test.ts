import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

// Static guard for audit C1: the RLS lockdown migration must keep denying
// browser-side roles (PUBLIC / anon / authenticated) access to public-schema
// data. The app only reaches the database server-side via service_role or
// Prisma, so any client grant or policy reintroduced here reopens the
// PostgREST bypass (doctor/lab self-verification, family injection).
const sql = readFileSync(
  'supabase/migrations/20261216120000_lock_down_rls.sql',
  'utf8',
)

describe('RLS lockdown migration (audit C1)', () => {
  it('enables RLS on every public table dynamically', () => {
    expect(sql).toContain("FROM pg_tables WHERE schemaname = 'public'")
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY')
  })

  it('drops all existing policies on public tables dynamically', () => {
    expect(sql).toContain("FROM pg_policies WHERE schemaname = 'public'")
    expect(sql).toContain('DROP POLICY IF EXISTS')
  })

  it('creates no policies of its own', () => {
    expect(sql).not.toMatch(/CREATE\s+POLICY/i)
  })

  it('revokes table, sequence and function access from client roles', () => {
    expect(sql).toContain(
      'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated',
    )
    expect(sql).toContain(
      'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated',
    )
    expect(sql).toContain(
      'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated',
    )
    expect(sql).toContain(
      'REVOKE ALL ON SCHEMA public FROM PUBLIC, anon, authenticated',
    )
  })

  it('revokes default privileges so future objects stay locked down', () => {
    expect(sql).toMatch(
      /ALTER DEFAULT PRIVILEGES IN SCHEMA public\s+REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated/,
    )
    expect(sql).toMatch(
      /ALTER DEFAULT PRIVILEGES IN SCHEMA public\s+REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated/,
    )
    expect(sql).toMatch(
      /ALTER DEFAULT PRIVILEGES IN SCHEMA public\s+REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated/,
    )
  })

  it('grants nothing back to client roles', () => {
    expect(sql).not.toMatch(
      /^\s*GRANT\b[^;]*\bTO\s+(PUBLIC|anon|authenticated)\b/im,
    )
    expect(sql).not.toMatch(
      /ALTER DEFAULT PRIVILEGES[^;]*\bGRANT\b[^;]*\bTO\s+(PUBLIC|anon|authenticated)\b/i,
    )
  })

  it('does not force RLS, which would deny the table owner (Prisma)', () => {
    expect(sql).not.toMatch(/^\s*ALTER TABLE[^;]*FORCE ROW LEVEL SECURITY/im)
    expect(sql).not.toContain('FORCE ROW LEVEL SECURITY;')
  })

  it('preserves server access and verifies postconditions', () => {
    expect(sql).toContain('GRANT USAGE ON SCHEMA public TO service_role')
    expect(sql).toContain('rolbypassrls')
    expect(sql).toContain('has_table_privilege')
    expect(sql).toContain("NOTIFY pgrst, 'reload schema'")
  })
})
