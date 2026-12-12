import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/login', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
const r = await p.evaluate(() => {
  const bw = document.documentElement.clientWidth
  const out = { clientWidth: bw, scrollWidth: document.documentElement.scrollWidth, bodyOverflowX: getComputedStyle(document.body).overflowX, offenders: [] }
  for (const el of document.querySelectorAll('*')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    // find the widest elements and any whose own width exceeds the viewport
    if (rect.width > bw + 1) {
      const cs = getComputedStyle(el)
      out.offenders.push({
        tag: el.tagName, cls: String(el.className).slice(0, 60),
        w: Math.round(rect.width), minW: cs.minWidth, maxW: cs.maxWidth,
        display: cs.display, whiteSpace: cs.whiteSpace,
        children: el.children.length,
        text: (el.innerText || '').slice(0, 30),
      })
    }
  }
  out.offenders.sort((a, b) => b.w - a.w)
  return out
})
console.log(JSON.stringify(r, null, 1).slice(0, 1800))
await b.close()
