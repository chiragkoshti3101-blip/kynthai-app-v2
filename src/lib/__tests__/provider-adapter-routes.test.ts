import { expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
const m = vi.hoisted(() => ({ doctors: vi.fn(), users: vi.fn(), labs: vi.fn() }))
vi.mock('@/lib/db', () => ({ db: { user: { findMany: m.users }, doctorProfile: { findMany: m.doctors }, labProfile: { findMany: m.labs } } }))
vi.mock('@/lib/security', () => ({ rateLimit: () => null , rateLimitProduction: async () => null}))
vi.mock('@/lib/csrf', () => ({ checkCsrf: vi.fn() }))
vi.mock('@/lib/api-helpers', () => ({ jsonOk: (v: unknown) => Response.json(v), jsonError: (error: string, status: number) => Response.json({ error }, { status }), parseJsonCol: (v: string) => JSON.parse(v) }))
import { GET as doctors } from '@/app/api/doctors/route'
import { GET as labs } from '@/app/api/labs/route'
it('lists doctors through the adapter with verified-only filtering and actual provider name', async () => {
  m.doctors.mockResolvedValue([
    { id: 'd', userId: 'real', consultationFee: 5000, documents: 'private' },
    { id: 'demo-doc', userId: 'demo', consultationFee: 2000 },
  ])
  m.users.mockImplementation(async ({ where }) => where.isDemo ? [{ id: 'demo' }] : [{ id: 'real', name: 'Dr Test' }])
  const res = await doctors({ nextUrl: new URL('http://localhost/api?city=Boston') } as any)
  expect(m.doctors.mock.calls[0][0].where).toEqual({ verified: true, city: { contains: 'Boston', mode: 'insensitive' } })
  const data = await res.json()
  expect(data.map((row: { name: string }) => row.name)).toEqual(['Dr Test', 'Demo Doctor'])
  expect(JSON.stringify(data)).not.toContain('private')
  expect(m.users).toHaveBeenCalledTimes(2)
  expect(m.users).toHaveBeenCalledWith({ where: { id: { in: ['real', 'demo'] }, isDemo: true }, select: { id: true } })
  expect(m.users).toHaveBeenCalledWith({ where: { id: { in: ['real', 'demo'] }, isDemo: false }, select: { id: true, name: true } })
})
it('lists labs through the server adapter without anonymous REST grants', async () => {
  m.labs.mockResolvedValue([])
  expect((await labs({ nextUrl: new URL('http://localhost/api') } as any)).status).toBe(200)
  expect(m.labs.mock.calls[0][0].where).toEqual({ verified: true })
})
it('provider routes contain no raw SQL, runtime DDL or direct REST calls', () => {
  for (const route of ['doctors', 'labs', 'doctors/[id]', 'labs/[id]']) {
    const source = readFileSync(`src/app/api/${route}/route.ts`, 'utf8')
    expect(source).not.toMatch(/\$executeRaw|\$queryRaw|ALTER TABLE|rest\/v1/)
  }
})
