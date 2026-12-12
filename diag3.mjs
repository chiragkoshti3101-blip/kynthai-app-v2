import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/login', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
const r = await p.evaluate(() => {
  const bw = document.documentElement.clientWidth
  const out = []
  for (const el of document.querySelectorAll('*')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    if (rect.width > bw + 1 && el.children.length === 0) {
      out.push({ tag: el.tagName, cls: String(el.className).slice(0, 70), w: Math.round(rect.width), text: (el.innerText || el.value || '').slice(0, 40) })
    }
  }
  out.sort((a, b) => b.w - a.w)
  return { clientWidth: bw, widestLeaves: out.slice(0, 8) }
})
console.log(JSON.stringify(r, null, 1))
await b.close()
