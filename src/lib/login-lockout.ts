import { jsonError } from './api-helpers'
import { logSecurityEvent } from './security-audit'

const MAX_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000
const KEY_PREFIX = 'kynthai:lockout'

export interface LockoutStatus {
  locked: boolean
  remainingAttempts: number
  lockoutExpiresAt: number | null
}

// ── Serverless-safe store ─────────────────────────────────────────────
// Attempts are counted in Upstash Redis when configured (distributed, shared
// across all serverless instances) with a per-instance in-memory fallback so
// protection never silently disappears. The previous implementation returned
// "never locked" unconditionally, which left per-account brute force wide open.
type Bucket = { count: number; firstAt: number }

const memBuckets = new Map<string, Bucket>()
const memLockouts = new Map<string, number>()
const globalForLockout = globalThis as unknown as {
  __kynthaiLockoutBuckets?: Map<string, Bucket>
  __kynthaiLockouts?: Map<string, number>
}
const buckets = globalForLockout.__kynthaiLockoutBuckets ?? memBuckets
const lockouts = globalForLockout.__kynthaiLockouts ?? memLockouts
globalForLockout.__kynthaiLockoutBuckets = buckets
globalForLockout.__kynthaiLockouts = lockouts

// ── Bounded, self-cleaning in-memory state ─────────────────────────────────
// SCALE: both maps grew monotonically. `buckets` only lost entries on a
// successful login (resetLockout), so every email that ever failed a login
// stayed resident forever, and `lockouts` was never pruned at all. With real
// traffic that is an unbounded leak that ends in the process being OOM-killed.
// Same amortised strategy as rate-limit.ts: lazy sweep plus a hard ceiling.
const MAX_LOCKOUT_KEYS = 50_000
const SWEEP_EVERY = 64
let lockoutSweepCounter = 0

function maintainLockoutMaps(now: number): void {
  lockoutSweepCounter++
  if (lockoutSweepCounter < SWEEP_EVERY) return
  lockoutSweepCounter = 0
  for (const [key, bucket] of buckets) {
    if (bucket.firstAt + LOCKOUT_WINDOW_MS < now) buckets.delete(key)
  }
  for (const [key, until] of lockouts) {
    if (until < now) lockouts.delete(key)
  }
  if (buckets.size > MAX_LOCKOUT_KEYS) {
    const victims = [...buckets.entries()].sort((a, b) => a[1].firstAt - b[1].firstAt).slice(0, Math.ceil(MAX_LOCKOUT_KEYS * 0.1))
    for (const [k] of victims) buckets.delete(k)
  }
  if (lockouts.size > MAX_LOCKOUT_KEYS) {
    const victims = [...lockouts.entries()].sort((a, b) => a[1] - b[1]).slice(0, Math.ceil(MAX_LOCKOUT_KEYS * 0.1))
    for (const [k] of victims) lockouts.delete(k)
  }
}

function isRealConfig(url?: string, token?: string): boolean {
  if (!url || !token) return false
  if (url.length < 16 || token.length < 16) return false
  return !/PLACEHOLDER|placeholder|xxx|changeme|sample/i.test(url + token)
}

let redisClient: { get: (k: string) => Promise<string | null>; set: (k: string, v: string, opts?: { ex?: number }) => Promise<unknown>; incr: (k: string) => Promise<number>; expire: (k: string, s: number) => Promise<unknown>; del: (k: string) => Promise<unknown> } | null = null
let redisTried = false

async function getRedis() {
  if (redisTried) return redisClient
  redisTried = true
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!isRealConfig(url, token)) return null
  try {
    const { Redis } = await import('@upstash/redis')
    redisClient = new Redis({ url: url!, token: token! })
    return redisClient
  } catch {
    return null
  }
}

/**
 * Lockout key (M7): per email+IP pair. Keying by email alone let anyone
 * lock a victim out of their account from anywhere by failing 5 logins;
 * pair-keying confines the lockout to the attacking network; distributed
 * stuffing is bounded by the per-IP rate limits and CAPTCHA instead.
 */
function lockoutKey(email: string, ip?: string): string {
  return ip ? `${email.toLowerCase()}|${ip}` : email.toLowerCase()
}

export async function getLockoutStatus(email: string, ip?: string): Promise<LockoutStatus> {
  email = lockoutKey(email, ip)
  // CI runners share one IP and demo accounts — skip email lockout during E2E.
  if (process.env.CI === 'true') {
    return { locked: false, remainingAttempts: MAX_ATTEMPTS, lockoutExpiresAt: null }
  }
  const key = `${KEY_PREFIX}:${email.toLowerCase()}`
  const now = Date.now()

  try {
    const redis = await getRedis()
    if (redis) {
      const lockRaw = await redis.get(`${KEY_PREFIX}:locked:${email.toLowerCase()}`)
      if (lockRaw) {
        const expiresAt = Number(lockRaw)
        if (expiresAt > now) {
          return { locked: true, remainingAttempts: 0, lockoutExpiresAt: expiresAt }
        }
        await redis.del(`${KEY_PREFIX}:locked:${email.toLowerCase()}`)
        await redis.del(key)
      }
      const raw = await redis.get(key)
      const count = raw ? Number(raw) : 0
      return { locked: false, remainingAttempts: Math.max(0, MAX_ATTEMPTS - count), lockoutExpiresAt: null }
    }
  } catch {
    /* fall through to memory */
  }

  // In-memory fallback (per instance).
  const lockExpiry = lockouts.get(email.toLowerCase())
  if (lockExpiry && lockExpiry > now) {
    return { locked: true, remainingAttempts: 0, lockoutExpiresAt: lockExpiry }
  }
  if (lockExpiry) lockouts.delete(email.toLowerCase())
  const bucket = buckets.get(email.toLowerCase())
  const count = bucket && bucket.firstAt + LOCKOUT_WINDOW_MS > now ? bucket.count : 0
  return { locked: false, remainingAttempts: Math.max(0, MAX_ATTEMPTS - count), lockoutExpiresAt: null }
}

export async function checkAccountLockout(
  email: string,
  ip: string
): Promise<ReturnType<typeof jsonError> | null> {
  const status = await getLockoutStatus(email, ip)
  if (!status.locked) return null
  const retryAfter = Math.ceil((status.lockoutExpiresAt! - Date.now()) / 1000)
  const minutes = Math.ceil(retryAfter / 60)
  return jsonError(
    `Account temporarily locked due to too many failed login attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    423,
    'ACCOUNT_LOCKED',
    { retryAfterSeconds: retryAfter }
  )
}

export async function recordFailedAttempt(email: string, ip: string): Promise<void> {
  if (process.env.CI === 'true') return
  const key = lockoutKey(email, ip)
  const now = Date.now()

  try {
    const redis = await getRedis()
    if (redis) {
      const rKey = `${KEY_PREFIX}:${key}`
      const count = await redis.incr(rKey)
      if (count === 1) await redis.expire(rKey, Math.ceil(LOCKOUT_WINDOW_MS / 1000))
      if (count >= MAX_ATTEMPTS) {
        const lockUntil = now + LOCKOUT_WINDOW_MS
        await redis.set(`${KEY_PREFIX}:locked:${key}`, String(lockUntil), { ex: Math.ceil(LOCKOUT_WINDOW_MS / 1000) })
        await logSecurityEvent(key, 'auth.lockout', `ip=${ip} attempts=${count}`)
      }
      return
    }
  } catch {
    /* fall through to memory */
  }

  maintainLockoutMaps(now)
  const bucket = buckets.get(key)
  if (!bucket || bucket.firstAt + LOCKOUT_WINDOW_MS < now) {
    buckets.set(key, { count: 1, firstAt: now })
  } else {
    bucket.count++
  }
  const current = buckets.get(key)!
  if (current.count >= MAX_ATTEMPTS) {
    lockouts.set(key, now + LOCKOUT_WINDOW_MS)
    await logSecurityEvent(key, 'auth.lockout', `ip=${ip} attempts=${current.count}`)
  }
}

export async function resetLockout(email: string, ip?: string): Promise<void> {
  const key = lockoutKey(email, ip)
  // Also clear the legacy email-only key so pre-Batch-A lockouts don't linger.
  buckets.delete(email.toLowerCase())
  lockouts.delete(email.toLowerCase())
  buckets.delete(key)
  lockouts.delete(key)
  try {
    const redis = await getRedis()
    if (redis) {
      await redis.del(`${KEY_PREFIX}:${key}`)
      await redis.del(`${KEY_PREFIX}:locked:${key}`)
    }
  } catch {
    /* best effort */
  }
}
