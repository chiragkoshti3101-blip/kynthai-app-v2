const base = 'http://127.0.0.1:3344'
async function main() {
  const { chromium } = await import('@playwright/test')
  const assert = await import('node:assert/strict')
  const fs = await import('node:fs')
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})
  try {
    const page = await browser.newPage({serviceWorkers:'block'})
    await page.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort())
    page.on('pageerror', err => console.error('Page error',page.url(),err.message))
    const paths = fs.readFileSync(__dirname+'/urls.txt','utf8').trim().split(/\s+/).map(u=>new URL(u).pathname)
    const results = []
    for (const path of paths) {
      const res = await fetch(base + path)
      const html = await res.text()
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
      const h1 = (html.match(/<h1[ >]/g)||[]).length
      results.push({path, status:res.status,canonical,h1})
    }
    const bad = results.filter(r=>r.status!==200 || r.h1!==1 || r.canonical?.replace(/\/$/,'')!==('https://kynthai.app'+r.path).replace(/\/$/,''))
    console.log('Checked',results.length,'routes. Exceptions',bad)
    for (const width of [390,1440]) {
      await page.setViewportSize({width,height:850})
      for (const path of ['/','/privacy-practices','/download']) {
        await page.goto(base+path,{waitUntil:'load'})
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow')
        assert.equal(await page.locator('h1').count(),1)
      }
      assert.equal(await page.locator('a[download]').count(),0)
      await page.getByText('Kynthai in your browser',{exact:true}).click({timeout:6000})
      await page.waitForURL(base+'/login',{timeout:8000})
      console.log('PASS browser link',width,page.url())
    }
    assert.deepEqual(bad,[])
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
