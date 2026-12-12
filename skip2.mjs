import { chromium, devices } from 'playwright-core'
const b = await chromium.repl = chromium.launch ? await chromium.launch({ executablePath: '', args: ['--no-sandbox'] }) : null
const p = await b.newPage()
for (const url of ['https://kynthai.app/', 'https://kynthai.app/login', 'https://kynthai.app/pricing', 'https://kynthai.app/features']) {
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(2200)
  const r = await p.evaluate(() => {
    const link = document.querySelector('a[href="#main-content"]')
    const target = document.getElementById('main-content')
    return { link: !!link, target: !!target, hash: location.hash }
  })
  // activate the skip link and see where we land
  await p.evaluate(() => {
    const l = document.querySelector('a[href="#main-content"]')
    if (l) l.click()
  })
  await p.waitForTimeout(1200)
  const after = await p.evaluate(() => {
    const t = document.getElementById('main-content')
    const r = t ? t.getBoundingClientRect() : null
    return { hash: location.hash, scrolledToTarget: r ? Math.abs(r.top) < 60 || r.top < 0 : false, targetTop: r ? Math.round(r.top) : null }
  })
  console.log(url.padEnd(34) + ' link=' + r.link + ' target=' + r.target + ' | after click: hash=' + after.hash + ' targetTop=' + after.targetTop)
}
await b.close()
