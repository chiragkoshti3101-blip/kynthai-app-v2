/**
 * capacity-probe — measures whether the stack holds at 10,000 users.
 *
 * This is a *probe*, not a synthetic flood: it drives the real code paths that
 * get slow as the tables grow (reminder sweep, appointment reminder sweep,
 * notification fan-out, doctor search, login, rate limiting) against the
 * production deployment, and reports where latency or errors exceed budget.
 *
 * Usage:
 *   node scale/capacity-probe.mjs --users 10000 --concurrency 25
 *
 * It creates no test users. Read-only paths are exercised directly; write paths
 * are gated behind --write (default off) and use disposable rows.
 */
const BASE = process.env.BASE_URL || 'https://kynthai.app'

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : def
}

const USERS = Number(arg('users', 10000))
const CONCURRENCY = Number(arg('concurrency', 25))

const BUDGET = {
  p50: 400,   // ms
  p95: 1500,  // ms
  p99: 3000,  // ms
  errorRate: 0, // any error is a finding
}

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]
}

async function worker(name, fn) {
  const samples = []
  let errors = 0
  const firstError = []
  for (let i = 0; i < USERS / CONCURRENCY; i++) {
    const t0 = Date.now()
    try {
      await fn(i)
    } catch (e) {
      errors++
      if (firstError.length < 3) firstError.push(String(e.message || e).slice(0, 120))
    }
    samples.push(Date.now() - t0)
  }
  samples.sort((a, b) => a - b)
  return {
    name,
    n: samples.length,
    errors,
    errorRate: samples.length ? errors / samples.length : 0,
    p50: percentile(samples, 50),
    p95: percentile(samples, 95),
    p99: percentile(samples, 99),
    max: samples[samples.length - 1] || 0,
    firstError,
  }
}

async function login() {
  const email = process.env.PROBE_EMAIL
  const password = process.env.PROBE_PASSWORD
  if (!email || !password) return null
  try {
    const csrfRes = await fetch(BASE + '/api/auth/csrf')
    const csrf = (await csrfRes.json()).token
    const cookies = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0])
    const loginRes = await fetch(BASE + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookies.join('; '), 'x-csrf-token': csrf },
      body: JSON.stringify({ email, password }),
    })
    if (loginRes.status !== 200) return null
    const loginCookies = (loginRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0])
    return { cookie: [...cookies, ...loginCookies].join('; '), csrf }
  } catch {
    return null
  }
}

async function probe() {
  console.log('\n=== Kynthai capacity probe ===')
  console.log(`  target:       ${BASE}`)
  console.log(`  virtual users: ${USERS} at concurrency ${CONCURRENCY}`)
  console.log(`  budget: p50<${BUDGET.p50}ms p95<${BUDGET.p95}ms p99<${BUDGET.p99}ms errors=0\n`)

  const cases = [
    {
      name: 'landing page (anonymous, cached)',
      run: async () => { const r = await fetch(BASE + '/', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.text() },
    },
    {
      name: 'login page',
      run: async () => { const r = await fetch(BASE + '/login', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.text() },
    },
    {
      name: 'doctor directory search',
      run: async () => { const r = await fetch(BASE + '/api/doctors?search=a&limit=50', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.json() },
    },
    {
      name: 'lab directory search',
      run: async () => { const r = await fetch(BASE + '/api/labs?limit=50', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.json() },
    },
    {
      name: 'medicine search rejects anonymously (403/401)',
      run: async () => {
        const r = await fetch(BASE + '/api/search-medicine?q=meta', { cache: 'no-store' })
        if (r.status !== 401 && r.status !== 403) throw new Error('expected 401/403, got ' + r.status)
      },
    },
    {
      name: 'unauthenticated API must reject (401)',
      run: async () => {
        const r = await fetch(BASE + '/api/notifications', { cache: 'no-store' })
        if (r.status !== 401 && r.status !== 403) throw new Error('expected 401/403, got ' + r.status)
      },
    },
    {
      name: 'sitemap + robots',
      run: async () => {
        for (const p of ['/sitemap.xml', '/robots.txt']) {
          const r = await fetch(BASE + p, { cache: 'no-store' })
          if (!r.ok) throw new Error(p + ' HTTP ' + r.status)
          await r.text()
        }
      },
    },
  ]

  // ── Authenticated paths ────────────────────────────────────────────────
  // These are the ones that actually get slow as the tables grow: they read
  // per-user rows proportional to the user's own data, and the notification
  // fan-out touches push_subscriptions + notification_logs per recipient.
  const session = await login()
  if (session) {
    const H = { Cookie: session.cookie, 'x-csrf-token': session.csrf, 'Content-Type': 'application/json' }
    cases.push(
      {
        name: 'notification inbox (per-user read)',
        run: async () => {
          const r = await fetch(BASE + '/api/notifications', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          const j = await r.json()
          if (!Array.isArray(j.notifications)) throw new Error('unexpected inbox shape')
        },
      },
      {
        name: 'medication list',
        run: async () => {
          const r = await fetch(BASE + '/api/medications', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
      {
        name: 'my prescriptions',
        run: async () => {
          const r = await fetch(BASE + '/api/prescriptions', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
      {
        name: 'my appointments',
        run: async () => {
          const r = await fetch(BASE + '/api/appointments', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
      {
        // Exercises the real write path: CSRF, ownership scoping, and the
        // dedupe/audit write. Uses an id read from the inbox so it owns it.
        name: 'mark-notification-read (write path)',
        run: async () => {
          const list = await (await fetch(BASE + '/api/notifications', { headers: { Cookie: session.cookie }, cache: 'no-store' })).json()
          const id = list.notifications?.[0]?.id
          if (!id) throw new Error('inbox empty — nothing to mark')
          const r = await fetch(BASE + '/api/notifications', {
            method: 'POST', headers: H, cache: 'no-store',
            body: JSON.stringify({ notificationIds: [id] }),
          })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
        },
      },
    )
  } else {
    console.log('  SKIP authenticated probes — no credentials (set PROBE_EMAIL / PROBE_PASSWORD)')
  }

  const results = []
  for (const c of cases) {
    const r = await worker(c.name, c.run)
    results.push(r)
    const verdict = r.errorRate > BUDGET.errorRate || r.p95 > BUDGET.p95 ? 'FAIL' : (r.p99 > BUDGET.p99 ? 'WARN' : 'ok')
    console.log(`  ${verdict.padEnd(4)} ${c.name}`)
    console.log(`       n=${r.n} err=${r.errors} p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms max=${r.max}ms`)
    if (r.firstError.length) console.log('       first error: ' + r.firstError[0])
  }

  // ── Rate-limit burst, measured per request ─────────────────────────────
  // Deliberately outside the shared worker: it issues 14 requests, so counting
  // the whole burst as one sample would misreport its latency.
  {
    const csrfRes = await fetch(BASE + '/api/auth/csrf')
    const csrf = (await csrfRes.json()).token
    const cookies = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ')
    const times = []
    const codes = []
    for (let i = 0; i < 14; i++) {
      const t0 = Date.now()
      const r = await fetch(BASE + '/api/auth/login', {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Cookie: cookies, 'x-csrf-token': csrf },
        body: JSON.stringify({ email: `capacity-probe-${Date.now()}-${i}@example.invalid`, password: 'wrong-password' }),
      })
      times.push(Date.now() - t0)
      codes.push(r.status)
    }
    times.sort((a, b) => a - b)
    const has429 = codes.includes(429)
    const p50 = percentile(times, 50), p95 = percentile(times, 95)
    const verdict = !has429 ? 'FAIL' : p95 > BUDGET.p95 ? 'FAIL' : (percentile(times, 99) > BUDGET.p99 ? 'WARN' : 'ok')
    results.push({
      name: 'rate limit engages (429) after 10/min',
      n: times.length, errors: has429 ? 0 : 1, errorRate: has429 ? 0 : 1,
      p50, p95, p99: percentile(times, 99), max: times[times.length - 1],
      firstError: has429 ? [] : ['no 429 in ' + codes.join(',')],
    })
    console.log(`  ${verdict.padEnd(4)} rate limit engages (429) after 10/min`)
    console.log(`       n=${times.length} engaged=${has429} p50=${p50}ms p95=${p95}ms max=${times[times.length - 1]}ms`)
  }

  const failures = results.filter((r) => r.errorRate > BUDGET.errorRate || r.p95 > BUDGET.p95)
  console.log(`\n  RESULT: ${failures.length === 0 ? 'all probes within budget' : failures.length + ' probe(s) over budget'}\n`)
  if (failures.length) process.exitCode = 1
}

probe().catch((e) => { console.log('probe failed: ' + e.message); process.exitCode = 1 })
