import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
for (const [name, url] of [['landing','/'],['pricing','/pricing']]) {
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(2500)
  const r = await p.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('a,button,input,select,[role="button"],[role="switch"]')) {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none') continue
      if (/sr-only/.test(String(el.className||''))) continue
      if (el.closest('[class*="sr-only"]')) continue
      const text = (el.innerText || el.getAttribute('aria-label') || el.tagName).slice(0, 28).replace(/\n/g,' ')
      // ignore elements clipped out of the accessibility tree
      if (cs.clipPath && cs.clipPath !== 'none' && el.className) continue
      out.push({ text, w: Math.round(rect.width), h: Math.round(rect.height), tag: el.tagName, cls: String(el.className).slice(0,50), minH: cs.minHeight })
    }
    // only the ones under 44 in either axis
    return out.filter(o => o.w < 44 || o.h < 44).sort((a,b) => (a.h - b.h) || (a.w - b.w))
  })
  console.log('--- ' + name + ': ' + r.length + ' targets under 44px ---')
  for (const x of r.slice(0, 8)) console.log('   ' + x.w + 'x' + x.h + ' [' + x.tag + '.' + x.cls + '] minH=' + x.minH + ' "' + x.text + '"')
}
await b.close()
