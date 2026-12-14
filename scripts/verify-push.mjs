/**
 * verify-push — end-to-end Web Push proof.
 *
 * Proves the whole notification delivery chain against the deployed app:
 *   VAPID keypair → RFC 8291 encryption → HTTPS transport → the app's own
 *   sendNotification code → the receiver → offline decryption of the payload.
 *
 * Requires, in the environment:
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY   (the app's real keys)
 *   CRON_SECRET                                       (system token for /push)
 *   PUSH_CAPTURE_TOKEN                                (receiver authorisation)
 *   BASE_URL (default https://kynthai.app)
 *   TEST_EMAIL / TEST_PASSWORD                        (an isolated test-only account with no other devices)
 *
 * Run: npm run verify:push
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import { decrypt } from 'http_ece'

const BASE = process.env.BASE_URL || 'https://kynthai.app'
const VAPID_PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const VAPID_PRIV = process.env.VAPID_PRIVATE_KEY
const CAPTURE = process.env.PUSH_CAPTURE_TOKEN
const EMAIL = process.env.TEST_EMAIL
const PASSWORD = process.env.TEST_PASSWORD
const CRON = process.env.CRON_SECRET

const RUN = 'r' + Math.random().toString(36).slice(2, 10)
const fail = (msg) => { console.log('  FAIL: ' + msg); process.exitCode = 1 }
const ok = (msg) => console.log('  ok: ' + msg)

async function main() {
  console.log('\n=== Web Push end-to-end verification ===')
  console.log('  target: ' + BASE)

  if (!VAPID_PUB || !VAPID_PRIV) { fail('VAPID keys missing'); return }
  if (!CAPTURE) { fail('PUSH_CAPTURE_TOKEN missing — the receiver is disabled'); return }
  if (!EMAIL || !PASSWORD) { fail('TEST_EMAIL / TEST_PASSWORD required'); return }
  if (!CRON) { fail('CRON_SECRET required to call /api/notifications/push'); return }

  // 1) a real device keypair (the browser/OS side)
  const dev = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const djwk = dev.publicKey.export({ format: 'jwk' })
  const p256dh = Buffer.concat([
    Buffer.from([0x04]), Buffer.from(djwk.x, 'base64url'), Buffer.from(djwk.y, 'base64url'),
  ]).toString('base64url')
  const auth = crypto.randomBytes(16).toString('base64url')

  // 2) session
  const jar = []
  const req = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Cookie: jar.join('; '), ...(opts.headers || {}) },
      cache: 'no-store',
    })
    for (const c of res.headers.getSetCookie?.() || []) jar.push(c.split(';')[0])
    return res
  }
  const csrf = await (await req('/api/auth/csrf')).json()
  const login = await req('/api/auth/login', {
    method: 'POST', headers: { 'x-csrf-token': csrf.token },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  if (login.status !== 200) { fail('login ' + login.status); return }
  ok('authenticated')

  const me = await (await req('/api/auth/me')).json()
  const userId = me.user?.id
  if (!userId) { fail('no user id from /api/auth/me'); return }
  ok('user id resolved')

  // Only register the synthetic endpoint. Never clear other registrations.
  const endpoint = BASE + '/push-capture?run=' + RUN
  const sub = await req('/api/notifications/subscribe', {
    method: 'POST', headers: { 'x-csrf-token': csrf.token },
    body: JSON.stringify({ endpoint, keys: { p256dh, auth } }),
  })
  if (sub.status !== 200) { fail('subscribe ' + sub.status); return }
  ok('subscription registered with the app')

  try {
    // 5) tell the app to push — this runs the app's own sendNotification code
    const marker = 'verify-push-' + Date.now()
    const push = await req('/api/notifications/push', {
      method: 'POST',
      headers: { 'x-csrf-token': csrf.token, Authorization: 'Bearer ' + CRON },
      body: JSON.stringify({ title: marker, body: 'end-to-end payload check', type: 'test', userId }),
    })
    const pushBody = await push.json().catch(() => ({}))
    console.log('  push api: ' + push.status + ' ' + JSON.stringify(pushBody).slice(0, 80))

    await new Promise((r) => setTimeout(r, 3000))

    // 6) read the encrypted bytes the app actually delivered
    const capRes = await fetch(BASE + '/push-capture?run=' + RUN, {
      headers: { 'x-capture-token': CAPTURE }, cache: 'no-store',
    })
    const cap = (await capRes.json()).capture
    if (!cap || !cap.body) { fail('nothing captured for this run — the app never delivered a push'); return }
    const ageMs = Date.now() - cap.at
    if (ageMs > 30_000) { fail('capture is ' + Math.round(ageMs / 1000) + 's old — stale, not this run'); return }
    ok('fresh capture ' + Math.round(ageMs / 1000) + 's old')
    if (!cap.vapid) fail('no VAPID authorization header on the delivery')
    else ok('VAPID-signed delivery received')
    ok('content-encoding: ' + cap.encoding + ', ' + cap.len + ' bytes')

    // 7) decrypt it as a push service would
    const privJwk = dev.privateKey.export({ format: 'jwk' })
    const pubJwk = crypto.createPublicKey({ key: privJwk, format: 'jwk' }).export({ format: 'jwk' })
    const recipientPub = Buffer.concat([
      Buffer.from([0x04]), Buffer.from(pubJwk.x, 'base64url'), Buffer.from(pubJwk.y, 'base64url'),
    ])
    const authSecret = Buffer.from(auth, 'base64url')
    const ecdh = crypto.createECDH('prime256v1')
    ecdh.setPrivateKey(Buffer.from(privJwk.d, 'base64url'))
    const privateKey = {
      getPublicKey: () => recipientPub,
      computeSecret: (peer) => ecdh.computeSecret(peer),
      exportKey: () => recipientPub,
    }
    let plain
    try {
      plain = decrypt(Buffer.from(cap.body, 'base64'), { authSecret, privateKey, rs: 4096 }).toString('utf8')
    } catch (e) {
      fail('decrypt failed: ' + String(e.message).slice(0, 120)); return
    }
    if (!plain.includes(marker)) { fail('payload does not contain the sent title'); return }
    ok('decrypted payload matches what the app sent')

    console.log('\n  RESULT: Synthetic capture verified. Handset receipt still needs a device test.\n')
  } finally {
    const cleanup = await req('/api/notifications/subscribe', {
      method: 'DELETE', headers: { 'x-csrf-token': csrf.token },
      body: JSON.stringify({ endpoint }),
    })
    if (!cleanup.ok || (await cleanup.json()).removed !== 1) fail('could not confirm test registration cleanup')
    else ok('test subscription removed')
  }
}

main().catch((e) => { console.log('  ERROR: ' + e.message.slice(0, 200)); process.exitCode = 1 })
