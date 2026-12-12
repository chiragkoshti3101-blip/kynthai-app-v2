import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(3500)
const r = await p.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('button')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const txt = (el.innerText || el.getAttribute('aria-label') || '').slice(0, 24).replace(/\n/g, ' ')
    if (rect.width < 44 || rect.height < 44) out.push({ text: txt, w: Math.round(rect.width), h: Math.round(rect.height), cls: String(el.className).slice(0, 60) })
  }
  return out
})
console.log(JSON.stringify(r, null, 1).slice(0, 900))
await b.close()
