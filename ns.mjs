import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
const r = await p.evaluate(() => {
  const out = []
  for (const s of document.querySelectorAll('footer span')) {
    const inner = s.querySelector('span')
    if (inner) out.push({ outer: String(s.className).slice(0, 60) + ' | ' + (s.innerText||'').slice(0,26), inner: String(inner.className).slice(0,50) })
  }
  return out
})
console.log(JSON.stringify(r, null, 1))
await b.close()
