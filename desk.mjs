import { chromium } from 'playwright-core'
const b = await chromium.repl = chromium.launch ? await chromium.launch({ executablePath: '', args: ['--no-sandbox'] }) : null
