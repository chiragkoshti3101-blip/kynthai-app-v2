import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['iPhone 13'] })
const p = await ctx.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.waitForTimeout(5000)
const r = await p.evaluate(() => {
  const out = []
  for (const e of document.querySelectorAll('*')) {
    const cs = getComputedStyle(e)
    const rect = e.getBoundingClientRect()
    if (cs.opacity === '0' && cs.visibility !== 'hidden' && cs.display !== 'none' && rect.height > 20) {
      // walk up to find the animation wrapper
      let wrapper = e, depth = 0
      while (wrapper && depth < 5 && !/motion|framer|data-/.test(String(wrapper.className) + (wrapper.getAttribute('style') || ''))) { wrapper = wrapper.parentElement; depth++ }
      out.push({
        cls: String(e.className).slice(0, 60),
        tag: e.tagName, h: Math.round(rect.height),
        parentCls: wrapper ? String(wrapper.className).slice(0, 60) : '(none)',
        parentStyle: wrapper ? String(wrapper.getAttribute('style')).slice(0, 90) : '',
        text: (e.innerText || '').slice(0, 40).replace(/\n/g, ' '),
        inViewport: rect.top < 900 && rect.bottom > 0,
      })
    }
  }
  return out.slice(0, 8)
})
for (const x of r) {
  console.log('--- ' + x.tag + ' h=' + x.h + ' inViewport=' + x.inViewport + ' "' + x.text + '"')
  console.log('    cls: ' + x.cls)
  console.log('    parent: ' + x.parentCls + ' style=' + x.parentStyle)
}
await b.close()
