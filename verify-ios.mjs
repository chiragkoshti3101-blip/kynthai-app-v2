import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone 13'], hasTouch: true, isMobile: true })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(5000)
// 1) how much is still invisible?
const invisible = await p.evaluate(() => {
  let n = 0
  for (const e of document.querySelectorAll('div,section,article,p,h1,h2,h3')) {
    const cs = getComputedStyle(e)
    const r = e.getBoundingClientRect()
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && r.height > 20) n++
  }
  return n
})
// 2) frame stability during a long scroll
const frames = await p.evaluate(async () => {
  const t = []; let last = performance.now()
  return new Promise(res => {
    let n = 0
    const step = () => {
      window.scrollBy(0, 12)
      const now = performance.now(); t.push(now - last); last = now
      if (++n < 100) requestAnimationFrame(step); else res(t)
    }
    requestAnimationFrame(step)
  })
})
const s = frames.slice(15).sort((a,b)=>a-b)
console.log('elements still invisible: ' + invisible)
console.log('scroll p50=' + s[Math.floor(s.length*0.5)].toFixed(1) + 'ms p95=' + s[Math.floor(s.length*0.95)].toFixed(1) + 'ms worst=' + s[s.length-1].toFixed(1) + 'ms')
console.log('frames over 32ms: ' + frames.filter(x => x > 32).length + '/' + frames.length)
await b.close()
