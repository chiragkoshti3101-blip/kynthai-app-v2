/**
 * Unified rate limiting — single source of truth.
 *
 * Two functions:
 *   - rateLimit(req, max, windowMs) — synchronous, in-memory, for API route imports
 *   - rateLimitProduction(req, limit, windowMs) — async, Redis-backed, for auth helpers
 *
 * Both use HMR-safe global buckets and extract IP from trusted-proxy headers.
 */

import { NextRequest, NextResponse } from 'next/server'
// @upstash/* are loaded lazily (see getRedisLimiter) so the Edge Runtime bundle
// used by middleware does not pull in Node-only APIs (process.version) from the
// Upstash SDK, which previously emitted a build warning on every build.

// ── HMR-safe in-memory buckets ────────────────────────────────────────
const memBuckets = new Map<string, RateBucket>()
const globalForRate = globalThis as unknown as { __rateBuckets?: Map<string, RateBucket> }
const buckets = globalForRate.__rateBuckets ?? memBuckets
globalForRate.__rateBuckets = buckets

// ── Bounded, self-cleaning in-memory buckets ─────────────────────────────
// SCALE: two bugs here would take the app down under real load, well before
// 10,000 users:
//   1. Every unique ip:pathname pair creates an entry and nothing ever removed
//      it once its window passed. The map grew monotonically with traffic, so
//      a busy app exhausted memory and the process was OOM-killed.
//   2. A sweep on a timer never fires reliably on serverless, because a fresh
//      instance has no prior timer and an idle one is frozen.
// Fix: amortised lazy eviction — most calls do nothing, and roughly one in 64
// pays for a sweep of everything already expired. Plus a hard ceiling that
// drops the oldest entries, so even a pathological key fan-out cannot grow the
// map without bound.
const MAX_TRACKED_KEYS = 50_000
const SWEEP_EVERY = 64
let callsSinceSweep = 0

interface RateBucket { count: number; resetAt: number }

function sweepExpiredBuckets(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt < now) buckets.delete(key)
  }
}

function enforceCeiling(): void {
  if (buckets.size <= MAX_TRACKED_KEYS) return
  // Evict by resetAt ascending: the entries with the oldest windows are the
  // least costly to drop and the most likely to be dead.
  const entries = [...buckets.entries()].sort((a, b) => a[1].resetAt - b[1].resetAt)
  const drop = Math.max(entries.length - MAX_TRACKED_KEYS, Math.ceil(MAX_TRACKED_KEYS * 0.1))
  for (let i = 0; i < drop; i++) buckets.delete(entries[i][0])
}

function maintainBuckets(now: number): void {
  callsSinceSweep++
  if (callsSinceSweep < SWEEP_EVERY) return
  callsSinceSweep = 0
  sweepExpiredBuckets(now)
  enforceCeiling()
}

// Reject placeholder / sample config (mirrors nvidia.ts isRealProviderKey)
// so a template value falls back to in-memory instead of failing Redis
// calls on every request.
function isRealUpstashConfig(url: string | undefined, token: string | undefined): boolean {
  if (!url || !token) return false
  if (url.length < 16 || token.length < 16) return false
  return !/PLACEHOLDER|placeholder|xxx|changeme|sample/i.test(url + token)
}

export function isDistributedRateLimitActive(): boolean {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  return isRealUpstashConfig(url, token)
}

// ── IP extraction ─────────────────────────────────────────────────────
// M7: the FIRST x-forwarded-for entry is client-supplied and spoofable
// (rate-limit/lockout evasion, IP-block bypass). Platform headers set by
// the hosting edge win; otherwise take the entry appended by the nearest
// trusted proxy: TRUSTED_PROXY_HOPS entries from the end (default 1, the
// Vercel/Caddy single-proxy deployment).
export function getIp(req: NextRequest): string {
  const platform =
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim()
  if (platform) return platform
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length) {
      const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1)
      return parts[Math.max(0, parts.length - hops)]!
    }
  }
  return 'unknown'
}

// ── CORS allow-list (mirrors resolveCorsOrigin without the circular import) ──
function resolveCorsOriginValue(origin: string | null): string | null {
  if (!origin) return null
  const raw = process.env.CORS_ORIGIN || process.env.CORS_ALLOWED_ORIGINS || ''
  const allow = raw.split(',').map((s) => s.trim()).filter(Boolean)
  if (allow.length === 0) return null
  if (allow.includes(origin)) return origin
  // Sibling origins (kynthai.app <-> www.kynthai.app) are intentionally excluded:
  // only explicitly listed origins are trusted.
  return null
}

// ── Minimal security headers for rate-limit responses (avoids circular import) ──
function applyRateLimitSecurityHeaders(res: NextResponse, req: NextRequest): void {
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('X-Frame-Options', 'DENY')
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
  res.headers.set('Pragma', 'no-cache')
  res.headers.set('Expires', '0')
  const origin = req.headers.get('origin')
  // M7: never reflect an arbitrary Origin back. Only origins in the configured
  // allow-list get CORS headers; unknown origins get none, so cross-origin JS
  // cannot read rate-limit bodies/headers.
  const allowed = resolveCorsOriginValue(origin)
  if (allowed) {
    res.headers.set('Access-Control-Allow-Origin', allowed)
    res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
    res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-CSRF-Token')
    res.headers.set('Access-Control-Expose-Headers', 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-Request-Id')
    res.headers.set('Access-Control-Max-Age', '86400')
    res.headers.set('Vary', 'Origin')
  }
}

// ── Synchronous in-memory rate limit ─────────────────────────────────
export function rateLimit(req: NextRequest, max = 60, windowMs = 60000, opts?: { globalKey?: boolean }): NextResponse | null {
  const ip = getIp(req)
  const key = opts?.globalKey ? `global:${ip}` : `${ip}:${req.nextUrl.pathname}`
  const now = Date.now()
  maintainBuckets(now)
  let bucket = buckets.get(key)
  if (!bucket || bucket.resetAt < now) { bucket = { count: 0, resetAt: now + windowMs }; buckets.set(key, bucket) }
  bucket.count++
  if (bucket.count > max) {
    const res = NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((bucket.resetAt - now) / 1000)) } }
    )
    applyRateLimitSecurityHeaders(res, req)
    return res
  }
  return null
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  reset: number
  response: NextResponse | null
}

// ── Async awareness rate limit with info (used by proxy) ────────────
export async function rateLimitWithInfo(reqOrKey: NextRequest | string, limit = 60, windowMs = 60000): Promise<RateLimitResult> {
  const key = typeof reqOrKey === 'string' ? reqOrKey : getIp(reqOrKey) + ':' + (reqOrKey as NextRequest).nextUrl.pathname
  const now = Date.now()
  let bucket = buckets.get(key)
  if (!bucket || bucket.resetAt < now) { bucket = { count: 0, resetAt: now + windowMs }; buckets.set(key, bucket) }
  bucket.count++
  const remaining = Math.max(0, limit - bucket.count)
  if (bucket.count > limit) {
    const res = NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((bucket.resetAt - now) / 1000)) } }
    )
    return {
      allowed: false,
      remaining: 0,
      reset: bucket.resetAt,
      response: res,
    }
  }
  return { allowed: true, remaining, reset: bucket.resetAt, response: null }
}

