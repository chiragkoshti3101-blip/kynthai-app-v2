/**
 * device-sweep — run the mobile-agent-testers persona matrix against the live site.
 *
 * One pass per persona, each at that persona's real device, font scale, theme and
 * locale. Checks the things that actually break per phone size:
 *   - horizontal overflow (content wider than the viewport)
 *   - content clipped or unreachable
 *   - tap targets below the 44px minimum, or overlapping
 *   - text rendered at an unreadably small size
 *   - console / page errors
 *
 * Usage: node scale/device-sweep.mjs [--base https://kynthai.app] [--persona anna]
 */
import { chromium, devices } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const arg = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d }
const BASE = arg('base', process.env.BASE_URL || 'https://kynthai.app')
const ONLY = arg('persona', '')

const here = path.dirname(new URL(import.meta.url).pathname)
const personas = JSON.parse(fs.readFileSync(path.join(here, 'devices/personas.json'), 'utf8'))

/** Map a persona to a Playwright device descriptor (or a raw viewport). */
function descriptor(p) {
  const d = p.device || {}
  if (p.platform === 'web' && d.emulate && devices[d.emulate]) return devices[d.emulate]
  const byProfile = {
    'Nexus 5': devices['Nexus 5'],
    'Pixel 3a': devices['Pixel 3'],
    'Pixel 3': devices['Pixel 3'],
    'Pixel 4': devices['Pixel 4'],
    'Pixel 4a': devices['Pixel 4a'],
    'Pixel 5': devices['Pixel 5'],
    'Pixel 6': devices['Pixel 7'],
    'Pixel 7': devices['Pixel 7'],
    'Pixel 8': devices['Pixel 7'],
    'Pixel Tablet': devices['Galaxy Tab'],
  }
  const hit = byProfile[d.profile] || byProfile[d.name] || devices['Pixel 7']
  return hit
}

const PAGES = [
  { name: 'landing', path: '/' },
  { name: 'login', path: '/login' },
  { name: 'pricing', path: '/pricing' },
  { name: 'features', path: '/features' },
]

const findings = []
async function checkPersona(browser, p) {
  const d = descriptor(p)
  const device = p.device || {}
  const ctx = await browser.newContext({
    ...d,
    // Persona-controlled accessibility settings, which is where per-phone-size
    // breakage actually shows up.
    viewport: { ...d.viewport, width: d.viewport.width, height: d.viewport.height },
    deviceScaleFactor: d.deviceScaleFactor,
    colorScheme: device.theme === 'dark' ? 'dark' : 'light',
    locale: p.locale || 'en-US',
    reducedMotion: device.reduce_motion ? 'reduce' : 'no-preference',
    forcedColors: device.increase_contrast ? 'active' : 'none',
  })
  // Font scale is not a Playwright context option; emulate it via CSS zoom-like
  // scaling on <html>, which is what Android's font scale does to layout.
  const fontScale = Number(device.font_scale || 1)
  const page = await ctx.newPage()
  if (fontScale !== 1) {
    // Inject before the page's own scripts run. Doing this with addStyleTag
    // after navigation inserts a <style> node that React then has to reconcile
    // against the server-rendered tree, which surfaces as a spurious hydration
    // error (#418) that is an artefact of the harness rather than the app.
    await page.addInitScript((scale) => {
      const style = document.createElement('style')
      style.textContent = `html { font-size: ${scale}rem !important; }`
      const apply = () => { if (document.head) document.head.appendChild(style); else requestAnimationFrame(apply) }
      apply()
    }, fontScale)
  }
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 90)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 90)) })

  for (const pg of PAGES) {
    await page.goto(BASE + pg.path, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {})
    await page.waitForTimeout(2200)
    const r = await page.evaluate(() => {
      const out = { overflowX: 0, narrowTargets: [], overlap: [], hidden: [], tinyText: 0 }
      const de = document.documentElement
      out.overflowX = de.scrollWidth - de.clientWidth
      const bw = de.clientWidth
      // Horizontal overflow is the most common per-size failure, but a
      // decorative layer that an ancestor clips on purpose is not a bug: the
      // blurred background orbs are deliberately oversized and sit inside an
      // overflow:hidden section. The page-level test is whether the document
      // itself overflows, which the caller already measures.
      const clipped = (el) => {
        let a = el.parentElement
        while (a && a !== document.documentElement) {
          const cs2 = getComputedStyle(a)
          if (/hidden|clip/.test(cs2.overflowX + cs2.overflowY + cs2.overflow)) return true
          a = a.parentElement
        }
        return false
      }
      for (const el of document.querySelectorAll('*')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        if (r.right > bw + 1 || r.left < -1) {
          const cs = getComputedStyle(el)
          if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue
          if (clipped(el)) continue
          out.hidden.push((el.tagName || '') + '.' + String(el.className || '').slice(0, 40))
          if (out.hidden.length > 6) break
        }
      }
      // tap targets
      // A control that is only reachable by keyboard/AT is not a broken tap
      // target. `sr-only` collapsible skip links, screen-reader-only labels and
      // clipped text measure 1x1 on purpose and expand to a real target on focus
      // (verified: the skip link goes 1x1 -> 181x48). Flagging them is noise.
      const isVisuallyHidden = (el, cs) =>
        cs.visibility === 'hidden' || cs.display === 'none' ||
        /sr-only|visually-hidden/.test(String(el.className || '')) ||
        (cs.clipPath && cs.clipPath !== 'none') ||
        (cs.clip && cs.clip !== 'auto' && cs.clip !== 'rect(auto, auto, auto, auto)')
      for (const el of document.querySelectorAll('a,button,input,select,[role="button"]')) {
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const cs = getComputedStyle(el)
        if (isVisuallyHidden(el, cs)) continue
        // WCAG 2.5.8 excepts "targets in a sentence or in a block of text": an
        // inline link surrounded by prose cannot be enlarged without reflowing
        // the paragraph it sits in. Only flag interactive-looking controls.
        const parent = el.parentElement
        const inProse = parent && (
          parent.tagName === 'P' || parent.tagName === 'SPAN' ||
          parent.tagName === 'LI' || parent.tagName === 'TD'
        ) && !/flex|grid/.test(getComputedStyle(parent).display)
        if (inProse) continue
        if (r.width < 44 || r.height < 44) {
          out.narrowTargets.push(Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (el.getAttribute('aria-label') || el.innerText || el.tagName).slice(0, 30))
          if (out.narrowTargets.length > 5) break
        }
      }
      // unreadably small body text
      for (const el of document.querySelectorAll('p,span,li,a,button')) {
        if (!el.textContent || el.textContent.trim().length < 12) continue
        const fs = parseFloat(getComputedStyle(el).fontSize)
        if (fs && fs < 11) { out.tinyText++; if (out.tinyText > 5) break }
      }
      return out
    })
    const problems = []
    if (r.overflowX > 2) problems.push(`overflows horizontally by ${r.overflowX}px`)
    if (r.narrowTargets.length) problems.push(`${r.narrowTargets.length}+ tap targets under 44px (${r.narrowTargets[0]})`)
    if (r.tinyText > 3) problems.push(`${r.tinyText}+ text nodes under 11px`)
    if (r.hidden.length > 3) problems.push(`${r.hidden.length}+ elements outside the viewport`)
    if (errors.length) problems.push(`${errors.length} console errors (${errors[0]})`)
    if (problems.length) {
      findings.push({ persona: p.id, platform: p.platform, device: device.name || device.profile || 'web', fontScale, theme: device.theme || 'light', page: pg.name, problems })
    }
  }
  await ctx.close()
}

const browser = await chromium.launch({ args: ['--no-sandbox'] })
const SHELL = process.env.PLAYWRIGHT_SHELL
if (SHELL) await browser.close()

const ids = ONLY ? [ONLY] : Object.keys(personas)
for (const id of ids) {
  const p = personas[id]
  if (!p) { console.log('unknown persona: ' + id); continue }
  process.stdout.write(`  ${id.padEnd(9)} ${p.platform.padEnd(8)} ${String(p.device?.name || p.device?.profile || 'web').padEnd(26)} font=${p.device?.font_scale || 1} `)
  await checkPersona(browser, p)
  console.log(findings.some((f) => f.persona === id) ? 'ISSUES' : 'ok')
}
await browser.close()

console.log('\n════════ DEVICE SWEEP RESULTS ════════')
if (!findings.length) {
  console.log('  No per-size defects found across ' + ids.length + ' personas.')
} else {
  const byProblem = {}
  for (const f of findings) for (const prob of f.problems) {
    const key = prob.replace(/\d+/g, 'N')
    byProblem[key] = (byProblem[key] || 0) + 1
  }
  console.log('  ' + findings.length + ' issue(s) across ' + new Set(findings.map((f) => f.persona)).size + ' personas:\n')
  for (const [k, v] of Object.entries(byProblem).sort((a, b) => b[1] - a[1])) console.log(`    ${String(v).padStart(3)}x  ${k}`)
  console.log('\n  detail:')
  for (const f of findings.slice(0, 25)) console.log(`    ${f.persona}/${f.page} [${f.device} font${f.fontScale} ${f.theme}]: ${f.problems.join('; ')}`)
}
process.exitCode = findings.length ? 1 : 0
