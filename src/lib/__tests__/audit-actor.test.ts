import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { auditUserId } from '../audit-actor'

const audit = vi.hoisted(() => ({ create: vi.fn(), createMany: vi.fn() }))
vi.mock('@/lib/db', () => ({ db: { auditLog: audit } }))
import { auditLog, logSecurityEvent, recordAudit, recordAuditSync } from '../audit-logger'

describe('audit writes', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

  it('reserves null for missing or synthetic actors and retains account ids', async () => {
    expect(auditUserId(undefined)).toBeNull()
    await recordAuditSync('system', 'chat.cleanup.cron')
    await logSecurityEvent(undefined, 'security.test')
    await auditLog({ action: 'auth.test' })
    await recordAuditSync('actual-account', 'account.read')
    expect(audit.create.mock.calls.map(([row]) => row.data.userId)).toEqual([null, null, null, 'actual-account'])
  })
  it('drains all batches even when no more events arrive', async () => {
    const writes = Array.from({ length: 101 }, (_, i) => recordAudit(i ? 'actual-account' : 'system', 'account.read'))
    await vi.advanceTimersByTimeAsync(2000)
    expect(audit.createMany.mock.calls.map(([row]) => row.data.length)).toEqual([50, 50, 1])
    expect(audit.createMany.mock.calls[0][0].data[0].userId).toBeNull()
    expect((await Promise.all(writes)).every(result => result.ok)).toBe(true)
  })
  it('returns a failed result and keeps private error details out of logs', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    audit.createMany.mockRejectedValueOnce(new Error('internal-only-fixture'))
    const write = recordAudit('system', 'system.test')
    await vi.advanceTimersByTimeAsync(1000)
    expect(await write).toEqual({ ok: false })
    expect(JSON.stringify(log.mock.calls)).not.toContain('internal-only-fixture')
  })
})
