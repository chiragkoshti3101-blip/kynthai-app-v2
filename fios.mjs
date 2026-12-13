import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone 13'], hasTouch: true, isMobile: true })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(5000)
const inv = await p.evaluate(() => {
  let n = 0
  for (const e of document.querySelectorAll('div,section,article,p,h1,h2,h3')) {
    const cs = getComputedStyle(e), r = e.getBoundingClientRect()
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && r.height > 20) n++
  }
  return n
})
const boot = await p.evaluate(() => !!document.getElementById('kynthai-boot'))
console.log('  invisible content (was 6): ' + inv)
console.log('  boot overlay present (was stuck): ' + boot)
await b.close()
