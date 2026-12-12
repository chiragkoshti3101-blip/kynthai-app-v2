import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
const css = `.prose-link {
  position: relative;
}
.prose-link::after {
  content: "";
  position: absolute;
  /* Grow vertically only. Horizontal growth is capped so neighbouring words on
     the same line do not steal each other\'s taps. */
  left: -2px;
  right: -2px;
  top: -12px;
  bottom: -12px;
  /* Never intercept taps meant for text selection or a neighbour on another line. */
  z-index: 0;
}
/* The link\'s own text must sit above its extended hit area. */
.prose-link > * {
  position: relative;
  z-index: 1;
}`
await p.setContent('<style>body{margin:0;font:16px/1.5 system-ui;width:360px;padding:12px}</style><style>' + css + '</style><p style="margin:0">Email <a class="prose-link" href="#" style="color:#0a7">support@kynthai.app</a> for help, or read the <a class="prose-link" href="#">policy</a>.</p>')
await p.waitForTimeout(400)
const r = await p.evaluate(() => {
  const a = document.querySelector('.prose-link')
  const rect = a.getBoundingClientRect()
  const lineH = 24 // 16px * 1.5
  // effective height = link text box + the ::after inset (12px each side)
  return {
    textBox: Math.round(rect.height),
    lineHeight: lineH,
    effectiveH: Math.round(rect.height + 24),
    meets44: rect.height + 24 >= 44,
    paraHeight: Math.round(document.querySelector('p').getBoundingClientRect().height),
    expectedParaHeight: lineH,
  }
})
console.log(JSON.stringify(r, null, 1))
console.log('paragraph height unchanged (no reflow): ' + (r.paraHeight === r.expectedParaHeight ? 'YES' : 'NO — reflowed'))
await b.close()
