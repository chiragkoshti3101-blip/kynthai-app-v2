import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone SE'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(3000)
const r = await p.evaluate(() => {
  const bw = document.documentElement.clientWidth
  const out = []
  for (const el of document.querySelectorAll('*')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') continue
    if (rect.right > bw + 1 || rect.left < -1) {
      // Is it clipped by an ancestor that intentionally hides overflow?
      let clipped = false
      let a = el.parentElement
      while (a && a !== document.documentElement) {
        const acs = getComputedStyle(a)
        if (/hidden|clip/.test(acs.overflowX + acs.overflow)) { clipped = true; break }
        a = a.parentElement
      }
      out.push({
        tag: el.tagName, cls: String(el.className).slice(0, 46),
        right: Math.round(rect.right), left: Math.round(rect.left), pos: cs.position,
        clippedByAncestor: clipped,
        text: (el.innerText || '').slice(0, 22).replace(/\n/g, ' '),
      })
    }
  }
  return { viewport: bw, docScrollWidth: document.documentElement.scrollWidth, items: out.slice(0, 8) }
})
console.log('viewport ' + r.viewport + ' | doc scrollWidth ' + r.docScrollWidth)
for (const x of r.items) console.log('  ' + x.tag + ' right=' + x.right + ' left=' + x.left + ' pos=' + x.pos + ' clipped=' + x.clippedByAncestor + ' "' + x.text + '" [' + x.cls + ']')
await b.close()
