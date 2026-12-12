import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...devices['Nexus 5'] })
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message.slice(0, 300)))
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text().slice(0, 300)) })
p.on('requestfailed', r => errs.push('REQFAIL: ' + r.url().slice(0, 120)))
for (const [name, url] of [['login','/login'],['pricing','/pricing'],['features','/features'],['landing','/']]) {
  errs.length = 0
  await p.goto('https://kynthai.app' + url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
  await p.waitForTimeout(4000)
  console.log('--- ' + name + ' ---')
  console.log(errs.length ? errs.slice(0,3).join('\n') : '  clean')
}
await b.close()
