/**
 * Use Node 22.18+ and inject DATABASE_URL, ENCRYPTION_KEY and (when available)
 * ENCRYPTION_PREVIOUS_KEY through a trusted runner. Dry run is the default.
 * node scripts/reencrypt-legacy.mjs --doctor-names-only [--apply]
 * node scripts/reencrypt-legacy.mjs --all-configured-fields [--apply]
 */
import { PrismaClient } from '@prisma/client'
import { decryptString, tryDecryptValue, encryptString, hashValue } from '../src/lib/encryption.ts'

const flags = new Set(process.argv.slice(2))
const apply = flags.has('--apply')
const namesOnly = flags.has('--doctor-names-only')
if ([...flags].some(x => !['--doctor-names-only', '--all-configured-fields', '--dry-run', '--apply'].includes(x))
  || (apply && flags.has('--dry-run')) || (namesOnly && flags.has('--all-configured-fields'))
  || (apply && !namesOnly && !flags.has('--all-configured-fields'))) {
  throw new Error('Use an explicit scope and either --apply or --dry-run.')
}
if (!process.env.DATABASE_URL || !/^[a-f0-9]{64}$/i.test((process.env.ENCRYPTION_KEY ?? '').trim())) {
  throw new Error('Set DATABASE_URL and a 32-byte hex ENCRYPTION_KEY in the runner.')
}

// Identifiers come exclusively from this fixed allowlist. Bind all data.
const targets = namesOnly ? { users: ['name_enc'] } : {
  users: ['name_enc', 'phone_enc', 'dateOfBirth_enc', 'allergies_enc'],
  doctor_profiles: ['licenseNumber_enc', 'bio_enc', 'rejectionReason_enc', 'ssn_enc'],
  notification_logs: ['title_enc', 'body_enc', 'recipient_enc'],
}
const lookupColumns = { phone_enc: 'phone_hash', licenseNumber_enc: 'licenseNumber_hash' }
const scope = namesOnly
  ? ' AND EXISTS (SELECT 1 FROM "doctor_profiles" d WHERE d."userId" = t.id)'
  : ''
const stats = { scanned: 0, current: 0, recoverable: 0, repaired: 0, unreadable: 0, changed: 0 }
const db = new PrismaClient({ log: [] })

async function rotateColumn(table, col) {
  let cursor = null
  const lookup = lookupColumns[col]
  for (;;) {
    const rows = await db.$queryRawUnsafe(
      `SELECT t.id, t."${col}" AS v FROM "${table}" t WHERE t."${col}" IS NOT NULL${scope}
       AND ($1::text IS NULL OR t.id > $1::text) ORDER BY t.id LIMIT 200`, cursor,
    )
    for (const row of rows) {
      stats.scanned++
      // Testing all keys here would skip the very rows that need rotating.
      try {
        decryptString(row.v)
        stats.current++
        continue
      } catch { /* Try authenticated legacy keys below. */ }
      const plain = tryDecryptValue(row.v)
      if (plain === null) { stats.unreadable++; continue }
      stats.recoverable++
      if (!apply) continue
      const next = encryptString(plain)
      if (decryptString(next) !== plain) throw new Error('Rotation verification failed')
      const extra = lookup ? `, "${lookup}" = $4` : ''
      const updated = await db.$executeRawUnsafe(
        `UPDATE "${table}" AS t SET "${col}" = $1${extra}
         WHERE t.id = $2 AND t."${col}" = $3${scope}`,
        next, row.id, row.v, ...(lookup ? [hashValue(plain)] : []),
      )
      if (updated === 1) stats.repaired++
      else stats.changed++
    }
    if (rows.length < 200) break
    cursor = rows.at(-1).id
  }
}

try {
  for (const [table, columns] of Object.entries(targets)) {
    for (const col of columns) await rotateColumn(table, col)
  }
  console.log(JSON.stringify({ dryRun: !apply, ...stats }))
  if (stats.unreadable || stats.changed) process.exitCode = 2
} catch {
  console.error('Rotation stopped. Check database access and schema, then run a new dry run.')
  process.exitCode = 1
} finally {
  await db.$disconnect()
}
