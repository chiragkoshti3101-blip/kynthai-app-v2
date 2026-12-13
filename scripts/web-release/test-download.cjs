async function main() {
  const { default: ts } = await import('typescript')
  const fs = await import('node:fs')
  const assert = await import('node:assert/strict')
  const jsx = await import('react/jsx-runtime')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const code=ts.transpileModule(fs.readFileSync('src/app/download/page.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  for(const url of ['', '   ', 'https://example.org/test.apk']){
   const exports={}, stub=()=>null
   const imports=id=>id==='react/jsx-runtime'?jsx:id==='next/link'?{default:'a'}:new Proxy({},{get:()=>stub})
   new Function('exports','require','process',code)(exports,imports,{env:{NEXT_PUBLIC_APK_URL:url}})
   const html=renderToStaticMarkup(exports.default())
   const enabled=Boolean(url.trim())
   for(const label of ['Download Android APK','Install steps','Install unknown apps']) assert.equal(html.includes(label),enabled,label)
   assert.equal(html.includes('No Android download yet'),!enabled)
   assert.ok(html.includes(enabled?url:'href="/login"'))
   console.log('PASS',JSON.stringify(url))
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
