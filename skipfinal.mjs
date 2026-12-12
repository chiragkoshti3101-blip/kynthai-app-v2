import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.setViewportSize({ width: 390, height: 844 })
for (const url of ['/', '/login', '/pricing', '/features']) {
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(2200)
  await p.evaluate(() => { const l = document.querySelector('a[href="#main-content"]'); if (l) l.click() })
  await p.waitForTimeout(1000)
  const r = await p.evaluate(() => {
    const t = document.getElementById('main-content')
    const rect = t ? t.getBoundingClientRect() : null
    return { target: !!t, top: rect ? Math.round(rect.top) : null, moved: rect ? Math.abs(rect.top) < 5 || rect.top <= 1 : false }
  })
  console.log(url.padEnd(11) + ' target=' + r.target + ' top=' + r.top + ' reached=' + r.moved)
}
// prose link hit area now works?
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
const hit = await p.evaluate(() => {
  const a = document.querySelector('.prose-link')
  if (!a) return 'no .prose-link rendered'
  const r = a.getBoundingClientRect()
  return { rendered: true, hitArea: Math.round(r.height + 26) }
})
console.log('prose-link: ' + JSON.stringify(hit))
await b.close()
