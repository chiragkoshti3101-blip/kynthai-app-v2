import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone 13'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(4000)

// 1) how many elements change opacity during a scroll?
const r = await p.evaluate(async () => {
  const snap = () => [...document.querySelectorAll('*')].map(e => getComputedStyle(e).opacity).join(',')
  const before = snap()
  window.scrollTo(0, 1500)
  await new Promise(r => setTimeout(r, 1200))
  const after = snap()
  return { changed: before !== after, beforeLen: before.length, afterLen: after.length }
})

// 2) is any element stuck at opacity 0 (content that never appears)?
const invisible = await p.evaluate(() => {
  const out = []
  for (const e of document.querySelectorAll('div,section,article,p,h1,h2,h3')) {
    const cs = getComputedStyle(e)
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && e.getBoundingClientRect().height > 20) {
      out.push(String(e.className).slice(0, 40) + ' h=' + Math.round(e.getBoundingClientRect().height))
    }
  }
  return out.slice(0, 6)
})

// 3) forced layout thrash: how many style recalcs during scroll?
const thrash = await p.evaluate(async () => {
  let recalc = 0
  const obs = new MutationObserver(() => { recalc++ })
  obs.observe(document.documentElement, { attributes: true, subtree: true })
  window.scrollTo(0, 3000)
  await new Promise(r => setTimeout(r, 1500))
  window.scrollTo(0, 6000)
  await new Promise(r => setTimeout(r, 1500))
  obs.disconnect()
  return recalc
})
console.log('opacity snapshot changed on scroll: ' + r.changed)
console.log('elements stuck invisible: ' + invisible.length)
for (const x of invisible) console.log('   ' + x)
console.log('style mutations during a long scroll: ' + thrash)
await b.close()
