import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/login', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2500)
const r = await p.evaluate(() => {
  const bw = document.documentElement.clientWidth
  const card = document.querySelector('.bg-card')
  const chain = []
  let el = card
  while (el && el !== document.documentElement) {
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    chain.push({
      tag: el.tagName, cls: String(el.className).slice(0, 58),
      w: Math.round(rect.width), x: Math.round(rect.x), right: Math.round(rect.right),
      pad: cs.paddingLeft + '/' + cs.paddingRight, minW: cs.minWidth, display: cs.display, box: cs.boxSizing,
    })
    el = el.parentElement
  }
  const sel = document.querySelector('.mt-4.flex.gap-2')
  const selRect = sel ? sel.getBoundingClientRect() : null
  const cardRect = card ? card.getBoundingClientRect() : null
  return {
    clientWidth: bw, scrollWidth: document.documentElement.scrollWidth,
    chain, selectorWidth: selRect && Math.round(selRect.width),
    selectorScrollWidth: sel && sel.scrollWidth,
    cardScrollWidth: card && card.scrollWidth,
    cardClientWidth: card && card.clientWidth,
  }
})
console.log('viewport ' + r.clientWidth + ' | doc scrollWidth ' + r.scrollWidth)
console.log('selector: clientW=' + r.selectorWidth + ' scrollW=' + r.selectorScrollWidth + ' | card: clientW=' + r.cardClientWidth + ' scrollW=' + r.cardScrollWidth)
console.log('--- ancestor chain (top = card) ---')
for (const c of r.chain) console.log('  ' + c.tag + ' w=' + c.w + ' x=' + c.x + ' right=' + c.right + ' pad=' + c.pad + ' minW=' + c.minW + ' [' + c.cls + ']')
await b.close()
