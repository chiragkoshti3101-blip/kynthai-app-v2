// Run only on the disposable, local Supabase instance created by CI.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID, createCipheriv } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { PrismaClient } from '@prisma/client'

if (process.env.GITHUB_ACTIONS !== 'true' ||
    !/^postgresql:\/\/[^/]+@127\.0\.0\.1:54322\/postgres$/.test(process.env.DATABASE_URL || '')) {
  throw new Error('This drill requires the disposable Actions database.')
}
const db = new PrismaClient({ log: [] })
const current = randomBytes(32)
const previous = randomBytes(32)
process.env.ENCRYPTION_KEY = current.toString('hex')
delete process.env.ENCRYPTION_PREVIOUS_KEY
const { decryptString } = await import('../src/lib/encryption.ts')
const fixture = 'Synthetic directory entry'
function seal(key) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(fixture, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
}
function run(apply, withPrevious, expectedExit) {
  const env = { ...process.env }
  if (withPrevious) env.ENCRYPTION_PREVIOUS_KEY = previous.toString('hex')
  const args = ['scripts/reencrypt-legacy.mjs', '--doctor-names-only']
  if (apply) args.push('--apply')
  const child = spawnSync(process.execPath, args, { env, encoding: 'utf8', timeout: 30000 })
  assert.equal(child.status, expectedExit, 'Unexpected rotation exit status')
  for (const sensitive of [fixture, previous.toString('hex'), current.toString('hex')]) {
    assert.ok(!(child.stdout + child.stderr).includes(sensitive), 'Unexpected sensitive output')
  }
  return JSON.parse(child.stdout.trim().split('\n').at(-1))
}
const ids = Array.from({ length: 3 }, () => 'rotation-' + randomUUID())
const originals = [seal(previous), seal(current), seal(previous)]
const read = async index => (await db.user.findUniqueOrThrow({ where: { id: ids[index] }, select: { name_enc: true } })).name_enc
try {
  for (const [i, id] of ids.entries()) {
    await db.user.create({ data: { id, email: id + '@example.invalid', name_enc: originals[i],
      ...(i < 2 ? { role: 'doctor', doctorProfile: { create: { specialization: 'Fixture' } } } : {}),
    } })
  }
  assert.equal(run(true, false, 2).unreadable, 1)
  assert.ok(await read(0) === originals[0], 'An unknown field was changed')
  const preview = run(false, true, 0)
  assert.equal(preview.recoverable, 1)
  assert.equal(preview.repaired, 0)
  assert.ok(await read(0) === originals[0], 'Dry run changed a row')
  assert.equal(run(true, true, 0).repaired, 1)
  assert.ok(decryptString(await read(0)) === fixture, 'Recovered field does not match')
  assert.ok(await read(1) === originals[1], 'Current field was rewritten')
  assert.ok(await read(2) === originals[2], 'Non-doctor field was rewritten')
  assert.equal(run(true, false, 0).repaired, 0)
  console.log('PASS scoped rotation, unavailable key, dry run, current-key read and idempotence')
} finally {
  await db.user.deleteMany({ where: { id: { in: ids } } })
  await db.$disconnect()
}
