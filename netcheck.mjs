import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
const bad = []
p.on('response', async r => { if (r.status() >= 500) bad.push(r.status() + ' ' + r.url().slice(0, 110)) })
p.on('requestfailed', r => bad.push('FAILED ' + r.url().slice(0, 110) + ' :: ' + (r.failure()?.errorText || '').slice(0, 40)))
await p.goto('https://kynthai.app/', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {})
await new Promise(r => setTimeout(r, 3000))
console.log('non-2xx responses: ' + bad.length)
for (const x of bad) console.log('  ' + x)
await b.close()
