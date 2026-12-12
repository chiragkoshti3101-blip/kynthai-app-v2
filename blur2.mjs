import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(3000)
const r = await p.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el)
    const f = cs.filter || ''
    if (!/blur/.test(f)) continue
    const rect = el.getBoundingClientRect()
    out.push({ filter: f, w: Math.round(rect.width), h: Math.round(rect.height), area: Math.round(rect.width * rect.height) })
  }
  return { count: out.length, totalArea: out.reduce((a, x) => a + x.area, 0), items: out.slice(0, 5) }
})
console.log('blurred elements: ' + r.count + ' | total blurred area: ' + r.totalArea + 'px²')
for (const x of r.items) console.log('  ' + x.filter + ' ' + x.w + 'x' + x.h)
await b.close()
