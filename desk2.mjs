import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.setViewportSize({ width: 1440, height: 900 })
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(4500)
const before = await p.evaluate(() => {
  let n = 0
  for (const e of document.querySelectorAll('div,section,article')) {
    const cs = getComputedStyle(e)
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && e.getBoundingClientRect().height > 20) n++
  }
  return n
})
await p.evaluate(() => window.scrollTo(0, 3000))
await new Promise(r => setTimeout(r, 1500))
const after = await p.evaluate(() => {
  let n = 0
  for (const e of document.querySelectorAll('div,section,article')) {
    const cs = getComputedStyle(e)
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && e.getBoundingClientRect().height > 20) n++
  }
  return n
})
console.log('desktop: invisible before scroll = ' + before + ' | after scroll = ' + after)
console.log('animation preserved on desktop: ' + (before > after ? 'YES (sections reveal on scroll)' : 'check'))
await b.close()
