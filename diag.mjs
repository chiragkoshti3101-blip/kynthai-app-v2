import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })

async function probe(label, dev, fontScale) {
  const ctx = await b.newContext({ ...dev, colorScheme: 'light' })
  const p = await ctx.newPage()
  if (fontScale !== 1) await p.addStyleTag({ content: 'html { font-size: ' + fontScale + 'rem !important; }' })
  for (const [name, url] of [['landing','/'],['login','/login']]) {
    await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
    await p.waitForTimeout(2200)
    const r = await p.evaluate(() => {
      const out = { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, offscreen: [], small: [], skip: null }
      const bw = document.documentElement.clientWidth
      for (const el of document.querySelectorAll('a,button,input,select,h1,h2,h3,p')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden' || cs.display === 'none') continue
        if (r.right > bw + 1) out.offscreen.push({ tag: el.tagName, cls: String(el.className).slice(0,44), w: Math.round(r.width), right: Math.round(r.right), text: (el.innerText||'').slice(0,28) })
        const fs = parseFloat(cs.fontSize)
        if (fs && fs < 11 && (el.innerText||'').trim().length > 8) out.small.push({ tag: el.tagName, cls: String(el.className).slice(0,44), px: fs, text: (el.innerText||'').slice(0,26) })
      }
      const skip = document.querySelector('a[href="#main"], a[href="#content"], .skip-link, [class*="skip"]')
      if (skip) { const sr = skip.getBoundingClientRect(); out.skip = { w: Math.round(sr.width), h: Math.round(sr.height), pos: getComputedStyle(skip).position, clip: getComputedStyle(skip).clipPath || 'none' } }
      return out
    })
    console.log('  ' + label + ' | ' + name + ' | font ' + fontScale + ': overflow=' + r.overflow + ' offscreen=' + r.offscreen.length + ' smallText=' + r.small.length + ' skip=' + JSON.stringify(r.skip))
    if (r.offscreen.length) console.log('      offscreen: ' + r.offscreen.slice(0,3).map(o => o.tag + '.' + o.cls + ' right=' + o.right + ' "' + o.text + '"').join(' | '))
    if (r.small.length) console.log('      smallText: ' + r.small.slice(0,3).map(s => s.tag + '.' + s.cls + ' ' + s.px + 'px "' + s.text + '"').join(' | '))
  }
  await ctx.close()
}

await probe('Nexus 5 (small)', devices['Nexus 5'], 1.0)
await probe('Nexus 5 (small)', devices['Nexus 5'], 1.3)
await probe('Nexus 5 (small)', devices['Nexus 5'], 2.0)
await probe('Pixel 7', devices['Pixel 7'], 1.3)
await probe('iPhone 15 PM', devices['iPhone 15 Pro Max'], 1.3)
await b.close()
