import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
const bad = []
p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 120)) })
for (let run = 1; run <= 3; run++) {
  bad.length = 0
  await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {})
  await new Promise(r => setTimeout(r, 4000))
  console.log('run ' + run + ': ' + (bad.length ? bad.join(' | ') : 'clean'))
}
await b.close()
