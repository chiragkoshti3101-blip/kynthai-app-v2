/**
 * Local fixture only. Run against an isolated instance with synthetic data:
 * BASE_URL=http://127.0.0.1:3000 node scale/capacity-probe.mjs --users 10000 --concurrency 25
 * --users counts iterations per scenario, not distinct accounts. Optional
 * PROBE_EMAIL and PROBE_PASSWORD exercise one fixture account, read-only after login.
 * The existing production CI invocation runs a small anonymous smoke check only.
 */
const target = new URL(process.env.BASE_URL || 'http://127.0.0.1:3000')
const BASE = target.origin
const smoke = BASE === 'https://kynthai.app'
if (!smoke && !(target.protocol === 'http:' && ['127.0.0.1','[::1]'].includes(target.hostname))) {
  throw new Error('Use an isolated loopback fixture')
}
if (target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
  throw new Error('Expected a plain origin')
}
const request = (url, options = {}) => fetch(url, {
  ...options, redirect: 'error', signal: AbortSignal.timeout(10000)
})

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf('--' + name)
  return i >= 0 ? args[i + 1] : def
}

const USERS = smoke ? 1 : Number(arg('users', 100))
const CONCURRENCY = smoke ? 1 : Number(arg('concurrency', 10))
if (!Number.isSafeInteger(USERS) || USERS < 1 || USERS > 100000 ||
    !Number.isSafeInteger(CONCURRENCY) || CONCURRENCY < 1 || CONCURRENCY > 100) {
  throw new Error('Expected 1-100000 iterations and 1-100 workers')
}

const BUDGET = {
  p50: 400,   // ms
  p95: 1500,  // ms
  p99: 3000,  // ms
}

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return sorted[idx]
}

async function worker(name, fn) {
  const samples = []
  let errors = 0
  const firstError = []
  let next = 0
  const run = async () => {
    while (next < USERS) {
      const i = next++
      const t0 = Date.now()
      try {
        await fn(i)
      } catch (e) {
        errors++
        if (firstError.length < 3) firstError.push(String(e.message || e).slice(0, 120))
      }
      samples.push(Date.now() - t0)
    }
  }
  await Promise.all(Array.from({ length: Math.min(USERS, CONCURRENCY) }, run))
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
    const csrfRes = await request(BASE + '/api/auth/csrf')
    const csrf = (await csrfRes.json()).token
    const cookies = (csrfRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0])
    const loginRes = await request(BASE + '/api/auth/login', {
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
  console.log(`  iterations per scenario: ${USERS} at concurrency ${CONCURRENCY}`)
  if (!smoke) console.log(`  budget: p50<${BUDGET.p50}ms p95<${BUDGET.p95}ms p99<${BUDGET.p99}ms errors=0\n`)

  const cases = [
    {
      name: 'landing page (anonymous)',
      run: async () => { const r = await request(BASE + '/', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.text() },
    },
    {
      name: 'login page',
      run: async () => { const r = await request(BASE + '/login', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.text() },
    },
    ...(smoke ? [] : [
    {
      name: 'doctor directory search',
      run: async () => { const r = await request(BASE + '/api/doctors?search=a&limit=50', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.json() },
    },
    {
      name: 'lab directory search',
      run: async () => { const r = await request(BASE + '/api/labs?limit=50', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); await r.json() },
    },
    {
      name: 'medicine search rejects anonymously (403/401)',
      run: async () => {
        const r = await request(BASE + '/api/search-medicine?q=meta', { cache: 'no-store' })
        await r.body?.cancel()
        if (r.status !== 401 && r.status !== 403) throw new Error('expected 401/403, got ' + r.status)
      },
    },
    {
      name: 'unauthenticated API must reject (401)',
      run: async () => {
        const r = await request(BASE + '/api/notifications', { cache: 'no-store' })
        await r.body?.cancel()
        if (r.status !== 401 && r.status !== 403) throw new Error('expected 401/403, got ' + r.status)
      },
    },
    ]),
    {
      name: 'sitemap + robots',
      run: async () => {
        for (const p of ['/sitemap.xml', '/robots.txt']) {
          const r = await request(BASE + p, { cache: 'no-store' })
          if (!r.ok) throw new Error(p + ' HTTP ' + r.status)
          await r.text()
        }
      },
    },
  ]

  if (smoke) console.log('  Production smoke only. No capacity inference.')
  const session = smoke ? null : await login()
  if (!smoke && !session && (process.env.PROBE_EMAIL || process.env.PROBE_PASSWORD)) {
    throw new Error('Fixture login failed or incomplete credentials')
  }
  if (session) {
    cases.push(
      {
        name: 'notification inbox (per-user read)',
        run: async () => {
          const r = await request(BASE + '/api/notifications', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          const j = await r.json()
          if (!Array.isArray(j.notifications)) throw new Error('unexpected inbox shape')
        },
      },
      {
        name: 'medication list',
        run: async () => {
          const r = await request(BASE + '/api/medications', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
      {
        name: 'my prescriptions',
        run: async () => {
          const r = await request(BASE + '/api/prescriptions', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
      {
        name: 'my appointments',
        run: async () => {
          const r = await request(BASE + '/api/appointments', { headers: { Cookie: session.cookie }, cache: 'no-store' })
          if (r.status !== 200) throw new Error('HTTP ' + r.status)
          await r.json()
        },
      },
    )
  } else if (!smoke) {
    console.log('  SKIP authenticated probes — no credentials (set PROBE_EMAIL / PROBE_PASSWORD)')
  }

  const failed = r => r.n !== USERS || r.errors > 0 ||
    (!smoke && (r.p50 > BUDGET.p50 || r.p95 > BUDGET.p95 || r.p99 > BUDGET.p99))
  const results = []
  for (const c of cases) {
    const r = await worker(c.name, c.run)
    results.push(r)
    const verdict = failed(r) ? 'FAIL' : 'ok'
    console.log(`  ${verdict.padEnd(4)} ${c.name}`)
    console.log(`       n=${r.n} err=${r.errors} p50=${r.p50}ms p95=${r.p95}ms p99=${r.p99}ms max=${r.max}ms`)
    if (r.firstError.length) console.log('       first error: ' + r.firstError[0])
  }

  if (results.some(failed)) process.exitCode = 1
}

probe().catch(e => { console.error('Probe failed:', e.message); process.exitCode = 1 })
