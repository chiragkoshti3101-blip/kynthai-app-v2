import { chromium } from 'playwright-core'
const IPHONE = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
}
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const ctx = await b.newContext({ ...IPHONE })
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message.slice(0, 90)))
p.on('console', m => { if (m.type() === 'error' && !/504|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 90)) })

for (const theme of ['light', 'dark']) {
  await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 })
  await p.evaluate(t => { try { localStorage.setItem('theme', t) } catch (e) {} }, theme)
  await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 })
  await new Promise(r => setTimeout(r, 3500))
  const before = await p.evaluate(() => ({
    boot: !!document.getElementById('kynthai-boot'),
    scroll: getComputedStyle(document.documentElement).overflowScrolling || getComputedStyle(document.documentElement).webkitOverflowScrolling,
    bg: getComputedStyle(document.body).backgroundColor,
  }))
  await p.evaluate(() => window.scrollTo(0, 1200))
  await new Promise(r => setTimeout(r, 1500))
  const after = await p.evaluate(() => ({
    boot: !!document.getElementById('kynthai-boot'),
    scrolled: window.scrollY > 100,
  }))
  console.log('--- ' + theme + ' ---')
  console.log('  boot overlay:  ' + (before.boot ? 'PRESENT' : 'removed') + ' / after scroll: ' + (after.boot ? 'REAPPEARED' : 'still removed'))
  console.log('  -webkit-overflow-scrolling: ' + before.scroll)
  console.log('  body bg:       ' + before.bg)
  console.log('  scroll works:  ' + (after.scrolled ? 'yes' : 'NO'))
}
console.log('\nerrors: ' + (errs.length ? errs.slice(0, 3).join(' | ') : 'NONE'))
await b.close()
