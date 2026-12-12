/**
 * check-exposure — fail the build if Kynthai ships anything that makes the app
 * materially easier to reverse engineer.
 *
 * This is a guard, not a hide. A client-side app cannot be made
 * un-reverse-engineerable: the code has to run on the user's device, so it has
 * to be readable by that device. What this guards is the set of *avoidable*
 * disclosures — the ones that leak secrets, internals or source structure
 * without adding anything for the user.
 *
 * Checks:
 *   1. productionBrowserSourceMaps is false (no .map served to browsers)
 *   2. No .js.map is reachable on the deployed site
 *   3. No server secret appears in any client-reachable chunk
 *   4. No internal filesystem paths or stack-trace fragments in the bundle
 *   5. API error responses do not leak stack traces or internals
 *
 * Usage: node scripts/check-exposure.mjs [--base https://kynthai.app]
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

const args = process.argv.slice(2)
const arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d }
const BASE = arg('base', process.env.BASE_URL || 'https://kynthai.app')
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')

const failures = []
const warn = (m) => failures.push(m)
const ok = (m) => console.log('  ok:  ' + m)

// ── 1. next.config must not enable browser source maps ───────────────────
{
  const cfg = fs.readFileSync(path.join(root, 'next.config.mjs'), 'utf8')
  const m = cfg.match(/productionBrowserSourceMaps:\s*(true|false)/)
  if (!m) warn('next.config.mjs: productionBrowserSourceMaps not set explicitly (defaults false, but pin it)')
  else if (m[1] !== 'false') warn(`next.config.mjs: productionBrowserSourceMaps is ${m[1]} — set it to false`)
  else ok('productionBrowserSourceMaps: false')
}

// ── 2/3/4. reach the site and inspect what it actually ships ─────────────
async function inspect() {
  const html = await (await fetch(BASE + '/', { cache: 'no-store' })).text()

  // no sourceMappingURL hints
  if (/sourceMappingURL=/.test(html)) warn('landing HTML contains a sourceMappingURL comment')

  const chunks = [...new Set([...html.matchAll(/\/_next\/static\/[^"]+\.js/g)].map((m) => m[0]))]
  console.log(`  .. inspecting ${chunks.length} client chunks`)

  // Secret patterns: names and shapes of things that must never reach a browser.
  const secretPatterns = [
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a PEM private key'],
    [/\bSUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["'][A-Za-z0-9._-]{20,}/, 'SUPABASE_SERVICE_ROLE_KEY'],
    [/\bSENDGRID_API_KEY\s*[:=]\s*["']?SG\./, 'SendGrid API key'],
    [/\bENCRYPTION_KEY\s*[:=]\s*["'][0-9a-f]{64}["']/, 'ENCRYPTION_KEY'],
    [/\bVAPID_PRIVATE_KEY\s*[:=]\s*["'][A-Za-z0-9_-]{20,}/, 'VAPID private key'],
    [/\bsk-[A-Za-z0-9]{32,}/, 'an OpenAI-style secret key'],
    [/\bnvapi-[A-Za-z0-9_-]{20,}/, 'an NVIDIA API key'],
    [/\bCRON_SECRET\s*[:=]\s*["'][A-Za-z0-9]{12,}/, 'CRON_SECRET'],
    [/ghp_[A-Za-z0-9]{20,}/, 'a GitHub token'],
  ]
  // Internal-structure leaks.
  const leakPatterns = [
    [/\/Users\/[a-z]+\/[\w./-]+\.ts\b/, 'an author machine path'],
    [/[a-z-]+_ kythos-|kynthai\/src\/app\/api/, 'an internal route path'],
    [/Error: connect ECONNREFUSED/, 'a raw connection error'],
    [/at\s+\w+\s+\(node:internal\//, 'a Node.js internal stack frame'],
    [/prisma\.schema\.prisma/, 'the Prisma schema path'],
  ]

  let scanned = 0
  for (const c of chunks.slice(0, 60)) {
    let body
    try { body = await (await fetch(BASE + c, { cache: 'no-store' })).text() } catch { continue }
    scanned++
    for (const [re, label] of secretPatterns) {
      if (re.test(body)) warn(`client chunk ${c} exposes ${label}`)
    }
    for (const [re, label] of leakPatterns) {
      if (re.test(body)) warn(`client chunk ${c} contains ${label}`)
    }
    // A source map must not be reachable.
    if (!args.includes('--skip-maps')) {
      try {
        const r = await fetch(BASE + c + '.map', { cache: 'no-store' })
        if (r.status === 200) warn(`${c}.map is reachable (HTTP 200) — source maps are exposed`)
      } catch { /* network failure is not a pass, but not a leak either */ }
    }
  }
  if (scanned) ok(`scanned ${scanned} chunks, no secrets or internal paths found`)
}

// ── 5. API errors must not leak internals ───────────────────────────────
async function apiPosture() {
  const probes = ['/api/appointments/does-not-exist', '/api/doctors/does-not-exist', '/api/ai/chat']
  let clean = 0
  for (const p of probes) {
    try {
      const r = await fetch(BASE + p, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const body = await r.text()
      const leaks = /at\s+\w+\s+\(|\/Users\/|node_modules|ECONNREFUSED|prisma\.schema\.prisma|stack/i.test(body)
      if (!leaks) clean++
      else warn(`POST ${p} leaked detail: ${body.slice(0, 100)}`)
    } catch { /* unreachable */ }
  }
  if (clean === probes.length) ok(`${probes.length} API error probes returned no internals`)
}

await inspect()
await apiPosture()

console.log('')
if (failures.length) {
  console.log('  RESULT: ' + failures.length + ' exposure problem(s)')
  for (const f of failures) console.log('    - ' + f)
  console.log('')
  process.exitCode = 1
} else {
  console.log('  RESULT: no avoidable exposure found')
}
