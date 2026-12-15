import { randomBytes, randomUUID } from 'node:crypto'
import { expect, test } from 'vitest'
import { db } from '../../src/lib/supabase-db'
import { parseTimes } from '../../src/lib/parse-times'
import { clockParts, isDueNow } from '../../src/lib/reminder-clock'

// The CI Supabase stack is disposable. No remote target or adjustable load.
// Measure production adapter reads, including decryption, separately from
// time spent waiting in the bounded fixture queue.
test.skipIf(process.env.RUN_LOCAL_SCHEDULE_BURST !== '1')('10,000 schedules through isolated PostgREST', async () => {
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.CI !== 'true' || process.env.VERCEL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL !== 'http://127.0.0.1:54321' || process.env.SUPABASE_URL ||
      process.env.DATABASE_URL !== 'postgresql://127.0.0.1:54322/postgres' ||
      process.env.DIRECT_URL !== process.env.DATABASE_URL ||
      process.env.ENCRYPTION_TRANSITIONAL !== 'false' || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Only available on the isolated CI stack')
  }
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex')
  const prefix = 'local-schedule-' + randomUUID() + '-'
  const ids = Array.from({ length: 10_000 }, (_, i) => prefix + i)
  const slots = ['08:00', '17:30']
  const clocks = ['Europe/London', 'Asia/Kolkata'].map(zone => clockParts(zone, new Date('2026-12-13T12:00:00Z')))
  const service: number[] = [], elapsed: number[] = []
  const parallel = 32
  let failures = 0
  try {
    for (let i = 0; i < ids.length; i += 250) {
      const batch = ids.slice(i, i + 250)
      await db.user.createMany({ data: batch.map(id => ({ id, email: id + '@example.invalid' })) })
      await db.medication.createMany({ data: batch.map((userId, j) => ({
        userId, name: 'Synthetic ' + (i + j), times: JSON.stringify([slots[(i + j) % 2]]),
        frequency: 'daily', active: true,
      })) })
    }
    const start = performance.now()
    const lanes = Array.from({ length: parallel }, () => Promise.resolve())
    const pending = ids.map((userId, i) => {
      const lane = i % parallel
      return lanes[lane] = lanes[lane].then(async () => {
        const t = performance.now()
        try {
          const rows = await db.medication.findMany({
            where: { userId, active: true }, orderBy: { createdAt: 'desc' }, take: 25,
          })
          const times = rows.length === 1 ? parseTimes(rows[0].times) : []
          if (rows.length !== 1 || rows[0].userId !== userId || rows[0].name !== 'Synthetic ' + i ||
              times.length !== 1 || times[0] !== slots[i % 2] ||
              isDueNow(times[0], clocks[i % 2]) !== (i % 2 === 1)) failures++
        } catch {
          failures++
        }
        const end = performance.now()
        service.push(end - t)
        elapsed.push(end - start)
      })
    })
    await Promise.all(pending)
    const percentiles = (values: number[]) => {
      values.sort((a, b) => a - b)
      return { p95: Math.ceil(values[Math.ceil(values.length * 0.95) - 1]), p99: Math.ceil(values[Math.ceil(values.length * 0.99) - 1]) }
    }
    const serviceMs = percentiles(service)
    console.log('Local adapter schedule queue', JSON.stringify({
      scheduled: pending.length, completed: elapsed.length, parallel, failures, serviceMs,
      includingQueueMs: percentiles(elapsed), durationMs: Math.ceil(performance.now() - start),
    }))
    expect(elapsed).toHaveLength(ids.length)
    expect(failures).toBe(0)
    expect(serviceMs.p95).toBeLessThan(1500)
    expect(serviceMs.p99).toBeLessThan(3000)
  } finally {
    await db.user.deleteMany({ where: { id: { startsWith: prefix } } })
    expect(await db.user.count({ where: { id: { startsWith: prefix } } })).toBe(0)
  }
}, 180_000)
