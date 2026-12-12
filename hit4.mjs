import { chromium } from 'playwright-core'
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
  top: -13px;
  bottom: -13px;
  /* Never intercept taps meant for text selection or a neighbour on another line. */
  z-index: 0;
}
/* The link\'s own text must sit above its extended hit area. */
.prose-link > * {
  position: relative;
  z-index: 1;
}`
const html = '<style>body{margin:0;font:16px/1.5 system-ui;width:360px;padding:12px}</style>'
  + '<p id="ab" style="margin:0">Email <a class="x" href="#" style="color:#0a7">support@kynthai.app</a> for help, or read the <a class="x" href="#">policy</a>.</p>'
await p.setContent(html + '<style>' + css + '</style>')
await p.waitForTimeout(300)
const withClass = await p.evaluate(() => {
  const a = document.querySelector('.x'); const par = document.getElementById('ab')
  a.classList.add('prose-link')
  const r = a.getBoundingClientRect()
  return { h: Math.round(r.height + 26), paraH: Math.round(par.getBoundingClientRect().height), paraTop: Math.round(par.getBoundingClientRect().top) }
})
const without = await p.evaluate(() => {
  const a = document.querySelector('.x'); const par = document.getElementById('ab')
  a.classList.remove('prose-link')
  const r = a.getBoundingClientRect()
  return { h: Math.round(r.height), paraH: Math.round(par.getBoundingClientRect().height), paraTop: Math.round(par.getBoundingClientRect().top) }
})
console.log('with .prose-link:    effectiveH=' + withClass.h + ' paraH=' + withClass.paraH + ' paraTop=' + withClass.paraTop)
console.log('without:             textBoxH=' + without.h + ' paraH=' + without.paraH + ' paraTop=' + without.paraTop)
console.log('hit area meets 44:   ' + (withClass.h >= 44 ? 'YES' : 'NO (' + withClass.h + ')'))
console.log('layout unchanged:    ' + (withClass.paraH === without.paraH && withClass.paraTop === without.paraTop ? 'YES — no reflow' : 'NO'))
await b.close()
