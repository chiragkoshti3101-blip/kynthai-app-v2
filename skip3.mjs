import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
for (const url of ['/', '/login', '/pricing', '/features']) {
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(2200)
  const before = await p.evaluate(() => {
    const link = document.querySelector('a[href="#main-content"]')
    const target = document.getElementById('main-content')
    return { link: !!link, target: !!target }
  })
  await p.evaluate(() => {
    const l = document.querySelector('a[href="#main-content"]')
    if (l) l.click()
  })
  await p.waitForTimeout(1200)
  const after = await p.evaluate(() => {
    const t = document.getElementById('main-content')
    const r = t ? t.getBoundingClientRect() : null
    return { hash: location.hash, targetTop: r ? Math.round(r.top) : null }
  })
  console.log(url.padEnd(12) + ' link=' + before.link + ' target=' + before.target + ' | hash=' + after.hash + ' targetTop=' + after.targetTop)
}
await b.close()
