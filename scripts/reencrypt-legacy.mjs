/**
 * reencrypt-legacy — re-encrypt rows still on an old encryption key.
 *
 * After a key rotation, ciphertext written under the previous key cannot be
 * read by the current one. With `ENCRYPTION_PREVIOUS_KEY` set, this walks every
 * encrypted column, decrypts with whichever key works, and rewrites the value
 * under the current key. It never writes a value it could not read.
 *
 * Usage:
 *   ENCRYPTION_PREVIOUS_KEY=<old> node scripts/reencrypt-legacy.mjs [--dry-run]
 */
import { PrismaClient } from '@prisma/client'

const dryRun = process.argv.includes('--dry-run')
const db = new PrismaClient()
const enc = await import('../src/lib/encryption.ts')

/** model -> encrypted columns, mirroring MODEL_ENCRYPTED_FIELDS */
const TARGETS = {
  users: [['name_enc', 'name'], ['phone_enc', 'phone'], ['dateOfBirth_enc', 'dateOfBirth'], ['allergies_enc', 'allergies']],
  doctor_profiles: [['licenseNumber_enc', 'licenseNumber'], ['bio_enc', 'bio'], ['rejectionReason_enc', 'rejectionReason'], ['ssn_enc', 'ssn']],
  notification_logs: [['title_enc', 'title'], ['body_enc', 'body'], ['recipient_enc', 'recipient']],
}

let scanned = 0
let repaired = 0
let unreadable = 0

for (const [table, columns] of Object.entries(TARGETS)) {
  for (const [encCol, plainCol] of columns) {
    try {
      const rows = await db.$queryRawUnsafe(`SELECT id, "${encCol}" AS v FROM "${table}" WHERE "${encCol}" IS NOT NULL`)
      for (const row of rows) {
        scanned++
        const current = String(row.v)
        // Only act on values the CURRENT key cannot read.
        let readableNow = true
        try {
          const data = Buffer.from(current, 'base64')
          const keys = enc.decryptionKeys()
          const iv = data.subarray(0, 12); const tag = data.subarray(12, 28); const ct = data.subarray(28)
          const crypto = await import('node:crypto')
          readableNow = keys.some((k) => {
            try {
              const d = crypto.createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag)
              Buffer.concat([d.update(ct), d.final()])
              return true
            } catch { return false }
          })
        } catch { readableNow = false }
        if (readableNow) continue
        const reenc = enc.reencryptValue(current)
        if (reenc == null) { unreadable++; continue }
        if (dryRun) { repaired++; continue }
        await db.$executeRawUnsafe(`UPDATE "${table}" SET "${encCol}" = $1 WHERE id = $2`, reenc, String(row.id))
        repaired++
      }
    } catch (e) {
      console.log(`  ${table}.${encCol}: skipped (${String(e.message).slice(0, 70)})`)
    }
  }
}

console.log(`\n  scanned:   ${scanned}`)
console.log(`  repaired:  ${repaired}${dryRun ? ' (dry run — nothing written)' : ''}`)
console.log(`  unreadable: ${unreadable} (no available key can read these)`)
if (unreadable > 0) {
  console.log('  -> these values need to be re-entered. See scripts/reencrypt-legacy.mjs')
}
await db.$disconnect()
