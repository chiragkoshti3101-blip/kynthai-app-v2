# Web release checks

Run from the repository root after npm ci. The render test simulates absent, blank and configured Android URLs. Build with NEXT_PUBLIC_APK_URL unset for the browser checks.

```sh
node scripts/web-release/test-download.cjs
npm run build
cp -r public .next/standalone/
cp -r .next/static .next/standalone/.next/
HOSTNAME=127.0.0.1 PORT=3344 node .next/standalone/server.js
```

In another terminal, use Playwright Chromium or set CHROMIUM_PATH to a local Chromium executable.

```sh
node scripts/web-release/check-local.cjs
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3344 npx playwright test -c scripts/web-release/playwright.config.cjs ci-smoke.spec.ts
```

The browser checks cover canonical URLs and primary headings on 49 routes, mobile and desktop layouts, and the download page link to sign-in. The smoke suite requires a configured backend for the database health check.
