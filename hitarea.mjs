import { chromium, devices } from 'playwright-core'
const b = await chromium.launch({ executablePath: '', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.setContent('<style>body{margin:0;font:16px/1.5 sans-serif;width:360px;padding:16px}</style>'
  + '<style>'
  + document_style
  + '</style>'
  + '<p style="margin:0">Email <a class="prose-link" href="mailto:a@b.com" style="color:green">support@kynthai.app</a> for help, or read the <a class="prose-link" href="/x">policy</a>.</p>')
