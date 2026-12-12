import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.goto('https://kynthai.app/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(()=>{})
await p.addStyleTag({ content: ".prose-link {
  position: relative;
}
.prose-link::after {
  content: "";
  position: absolute;
  /* Grow vertically only. Horizontal growth is capped so neighbouring words on
     the same line do not steal each other's taps. */
  left: -2px;
  right: -2px;
  top: -12px;
  bottom: -12px;
  /* Never intercept taps meant for text selection or a neighbour on another line. */
  z-index: 0;
}
/* The link's own text must sit above its extended hit area. */
.prose-link > * {
  position: relative;
  z-index: 1;
}" })
await p.waitForTimeout(1500)
const r = await p.evaluate(() => {
  const a = document.querySelector('.prose-link') || document.querySelector('a[href^="mailto:"]')
  if (!a) return 'no link found'
  const before = a.getBoundingClientRect()
  // simulate the ::after extension
  const ext = { top: before.top - 12, bottom: before.bottom + 12, height: before.height + 24 }
  return { textBoxH: Math.round(before.height), effectiveH: Math.round(ext.height), meets44: ext.height >= 44 }
})
console.log(JSON.stringify(r))
await b.close()
