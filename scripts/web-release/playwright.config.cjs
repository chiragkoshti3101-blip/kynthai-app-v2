module.exports = {
  testDir: '../../e2e',
  workers: 1,
  retries: 0,
  timeout: 15000,
  use: {
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3344',
    serviceWorkers: 'block',
  },
  reporter: 'list',
}
