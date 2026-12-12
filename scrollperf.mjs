import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone 13'] })
const p = await ctx.newPage()
for (const url of ['/', '/login', '/pricing']) {
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(3500)
  const times = await p.evaluate(async () => {
    const frames = []
    let last = performance.now()
    return new Promise((resolve) => {
      let n = 0
      const max = 90
      const step = () => {
        window.scrollBy(0, 12)
        const now = performance.now()
        frames.push(now - last)
        last = now
        if (++n < max) requestAnimationFrame(step)
        else resolve(frames)
      }
      requestAnimationFrame(step)
    })
  })
  const sorted = times.slice(10).sort((a, b) => a - b)
  const p50 = sorted[Math.floor(sorted.length * 0.5)]
  const p95 = sorted[Math.floor(sorted.length * 0.95)]
  const worst = sorted[sorted.length - 1]
  const over32 = times.filter(t => t > 32).length
  console.log(url.padEnd(10) + ' frame p50=' + p50.toFixed(1) + 'ms p95=' + p95.toFixed(1) + 'ms worst=' + worst.toFixed(1) + 'ms | frames over 32ms: ' + over32 + '/' + times.length)
}
await b.close()
