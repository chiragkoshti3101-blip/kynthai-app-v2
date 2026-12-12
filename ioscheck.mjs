import { chromium } from 'playwright-core'
// iPhone 13 / iOS Safari profile
const IPHONE = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
}
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...IPHONE, permissions: [] })
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message.slice(0, 100)))
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 100)) })

// Count paint-ish mutations as a proxy for repaint churn
await p.addInitScript(() => {
  window.__bootRemoved = false
  const iv = setInterval(() => {
    if (!document.getElementById('kynthai-boot')) { window.__bootRemoved = true; clearInterval(iv) }
  }, 50)
})

for (const theme of ['light', 'dark']) {
  await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 })
  await p.evaluate((t) => { try { localStorage.setItem('theme', t) } catch (e) {} }, theme)
  await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 })
  await new Promise(r => setTimeout(r, 3500))
  const state = await p.evaluate(() => ({
    bootPresent: !!document.getElementById('kynthai-boot'),
    shellPresent: !!document.getElementById('kynthai-boot-shell'),
    theme: document.documentElement.className,
    bg: getComputedStyle(document.body).backgroundColor,
    bootOpacity: (() => { const b = document.getElementById('kynthai-boot'); return b ? getComputedStyle(b).opacity : 'removed' })(),
  }))
  console.log('--- ' + theme + ' mode ---')
  console.log('  boot element:      ' + (state.bootPresent ? 'STILL PRESENT' : 'removed'))
  console.log('  shell element:     ' + (state.shellPresent ? 'STILL PRESENT' : 'removed'))
  console.log('  html class:        ' + (state.theme || '(none)'))
  console.log('  body background:   ' + state.bg)
  // scroll to trigger repaints
  await p.evaluate(() => window.scrollTo(0, 800))
  await new Promise(r => setTimeout(r, 1200))
  const stillOk = await p.evaluate(() => !!document.getElementById('kynthai-boot'))
  console.log('  boot after scroll: ' + (stillOk ? 'REAPPEARED (blink source)' : 'still absent'))
}
console.log('\nerrors: ' + (errs.length ? errs.slice(0, 4).join(' | ') : 'NONE'))
await b.close()
