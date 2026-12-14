import { afterEach, expect, it, vi } from 'vitest'
import { db } from '@/lib/supabase-db'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('requests no demo name or unrelated private fields from PostgREST', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://database.example.invalid')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'synthetic-test-only')
  const requests: URLSearchParams[] = []
  vi.stubGlobal('fetch', async (input: string) => {
    requests.push(new URL(input).searchParams)
    return Response.json([])
  })
  const id = { in: ['one', 'two'] }
  await db.user.findMany({ where: { id, isDemo: true }, select: { id: true } })
  await db.user.findMany({ where: { id, isDemo: false }, select: { id: true, name: true } })
  await db.doctorProfile.findMany({ where: { verified: true }, select: { id: true, bio: true, city: true } })
  expect(requests.map(q => q.get('select'))).toEqual(['id', 'id,name,name_enc', 'id,bio,bio_enc,city'])
  expect(requests[0].get('and')).toContain('isDemo.eq."true"')
  expect(requests[1].get('and')).toContain('isDemo.eq."false"')
})
