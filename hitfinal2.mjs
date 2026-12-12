import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.setViewportSize({ width: 390, height: 844 })
for (const url of ['/', '/features', '/pricing']) {
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(2800)
  const r = await p.evaluate(() => {
    const out = { links: 0, ok: 0, sizes: [] }
    for (const a of document.querySelectorAll('a.prose-link')) {
      const rect = a.getBoundingClientRect()
      const pseudo = getComputedStyle(a, '::after')
      const h = parseFloat(pseudo.height || '0')
      out.links++
      if (h >= 44) out.ok++
      out.sizes.push(Math.round(h))
    }
    return out
  })
  console.log(url.padEnd(11) + ' prose-links=' + r.links + ' at 44px=' + r.ok + ' sizes=' + r.sizes.slice(0,4).join(','))
}
await b.close()
