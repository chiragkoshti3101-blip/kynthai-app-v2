import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
await p.addInitScript(() => {
  const style = document.createElement('style')
  style.textContent = 'html { font-size: 1.3rem !important; }'
  const apply = () => { if (document.head) document.head.appendChild(style); else requestAnimationFrame(apply) }
  apply()
})
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message))
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()) })
for (const [name, url] of [['landing','/'],['login','/login']]) {
  errs.length = 0
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(4500)
  console.log('--- ' + name + ' (font 1.3) ---')
  console.log(errs.length ? errs.slice(0,2).join('\n\n') : '  clean')
}
await b.close()
