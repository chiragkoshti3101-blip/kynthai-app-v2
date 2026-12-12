import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
// unfocused: should be visually hidden (1x1)
const before = await p.evaluate(() => {
  const a = document.querySelector('a[href="#main-content"]')
  const r = a.getBoundingClientRect(); const cs = getComputedStyle(a)
  return { w: Math.round(r.width), h: Math.round(r.height), position: cs.position, clip: cs.clipPath || cs.clip, overflow: cs.overflow }
})
// focused via keyboard: should become a usable target
await p.keyboard.press('Tab')
await p.waitForTimeout(600)
const after = await p.evaluate(() => {
  const a = document.activeElement
  const r = a.getBoundingClientRect(); const cs = getComputedStyle(a)
  return { text: (a.innerText||'').slice(0,25), w: Math.round(r.width), h: Math.round(r.height), position: cs.position, z: cs.zIndex }
})
console.log('BEFORE focus: ' + JSON.stringify(before))
console.log('AFTER  focus: ' + JSON.stringify(after))
console.log('focusable and becomes a real target: ' + (after.w >= 44 && after.h >= 44 ? 'YES' : 'NO — needs fixing'))
await b.close()
