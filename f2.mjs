import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/features', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(2800)
const r = await p.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('a,button,input,select,[role="button"],[role="switch"],[role="tab"]')) {
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none') continue
    if (/sr-only/.test(String(el.className||''))) continue
    if (el.closest('[class*="sr-only"]')) continue
    if (rect.width < 44 || rect.height < 44) {
      out.push({ text: (el.innerText||el.getAttribute('aria-label')||el.tagName).slice(0,26).replace(/\n/g,' '),
                 w: Math.round(rect.width), h: Math.round(rect.height), tag: el.tagName,
                 cls: String(el.className).slice(0,56), role: el.getAttribute('role') })
    }
  }
  return out.sort((a,b)=>(a.h-b.h)||(a.w-b.w)).slice(0,8)
})
for (const x of r) console.log(x.w + 'x' + x.h + ' [' + x.tag + (x.role?' role='+x.role:'') + '] "' + x.text + '" cls=' + x.cls)
await b.close()
