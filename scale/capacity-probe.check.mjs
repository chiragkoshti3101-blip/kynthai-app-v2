import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

function simulate(base, users, workers, failure = false) {
  const fixture = `
    let active = 0, peak = 0, total = 0
    globalThis.fetch = async (url, init) => {
      if (init.method || init.redirect !== 'error') throw Error('unexpected request')
      total++
      peak = Math.max(peak, ++active)
      await new Promise(resolve => setImmediate(resolve))
      active--
      const status = /notifications|search-medicine/.test(url) ? 401 : ${failure ? 503 : 200}
      return new Response('{}', { status })
    }
    process.on('exit', () => console.log('total', total, 'peak', peak))
  `
  return spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(fixture),
    fileURLToPath(new URL('./capacity-probe.mjs', import.meta.url)),
    '--users', String(users), '--concurrency', String(workers)
  ], { encoding: 'utf8', env: { BASE_URL: base } })
}

const local = 'http://127.0.0.1:3000'
test('all iterations run with bounded concurrency, including a partial batch', () => {
  const large = simulate(local, 10000, 25)
  assert.equal(large.status, 0, large.stderr)
  assert.match(large.stdout, /total 80000 peak 25/)
  const run = simulate(local, 103, 10)
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stdout, /total 824 peak 10/)
})
test('production only runs a single public smoke pass', () => {
  const run = simulate('https://kynthai.app', 10000, 25)
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stdout, /total 4 peak 1/)
})
test('invalid settings and failed responses cannot pass', () => {
  for (const args of [[local,0,1],[local,2,0],[local,1,1,true],['https://example.org',1,1]]) {
    assert.equal(simulate(...args).status, 1)
  }
})
