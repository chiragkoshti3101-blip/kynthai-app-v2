import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Web Push verification receiver.
 *
 * Stands in for a browser's push service so the real encrypted delivery path
 * can be exercised from outside the sandbox: a genuine subscription points
 * here, the app sends a real VAPID-signed RFC 8291 payload, and we persist the
 * raw encrypted bytes to Redis so they can be decrypted offline against the
 * device private key.
 *
 * POST is intentionally not token-gated: in Web Push the endpoint URL is the
 * capability, exactly as with a real push service. Reads ARE gated so captured
 * payloads stay private. `run` defaults to 'default' so a client that cannot
 * carry a query string still works.
 *
 * Inert in normal operation — nothing registers this endpoint unless
 * `npm run verify:push` runs.
 */
const PREFIX = 'dev:push-capture:'

function authorized(req: NextRequest): boolean {
  const expected = process.env.PUSH_CAPTURE_TOKEN
  if (!expected) return false
  const got = req.headers.get('x-capture-token') || ''
  return got.length === expected.length && got === expected
}

async function redisSet(key: string, value: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return
  await fetch(`${url}/set/${key}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
    cache: 'no-store',
  }).catch(() => {})
}

async function redisGet(key: string): Promise<string | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  const r = await fetch(`${url}/get/${key}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
  const j = await r.json().catch(() => ({}))
  return typeof j.result === 'string' ? j.result : null
}

const runId = (req: NextRequest) =>
  (req.nextUrl.searchParams.get('run') || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default'

export async function POST(req: NextRequest) {
  const body = Buffer.from(await req.arrayBuffer())
  await redisSet(PREFIX + runId(req), JSON.stringify({
    at: Date.now(),
    vapid: req.headers.get('authorization') || '',
    encoding: req.headers.get('content-encoding') || '',
    ttl: req.headers.get('ttl') || '',
    urgency: req.headers.get('urgency') || '',
    topic: req.headers.get('topic') || '',
    len: body.length,
    body: body.toString('base64'),
  }))
  return new NextResponse('{}', { status: 201, headers: { 'Content-Type': 'application/json' } })
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const raw = await redisGet(PREFIX + runId(req))
  let capture = null
  try { capture = raw ? JSON.parse(raw) : null } catch { capture = null }
  return NextResponse.json({ capture })
}
