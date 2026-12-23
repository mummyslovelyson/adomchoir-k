import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)))
const headers = source => Object.fromEntries(config.headers.find(rule => rule.source === source)
  .headers.map(({ key, value }) => [key, value]))

test('browser protections preserve same-origin camera capture', () => {
  const global = headers('/(.*)')
  assert.match(global['Content-Security-Policy'], /frame-ancestors 'none'/)
  assert.match(global['Content-Security-Policy'], /object-src 'none'/)
  const policy = global['Content-Security-Policy-Report-Only'] || global['Content-Security-Policy']
  assert.match(policy, /script-src 'self'(;|$)/)
  assert.match(policy, /connect-src 'self' https:\/\/adomchoir-backend\.onrender\.com(;|$)/)
  assert.equal(global['X-Frame-Options'], 'DENY')
  assert.equal(global['X-Content-Type-Options'], 'nosniff')
  assert.equal(global['Referrer-Policy'], 'strict-origin-when-cross-origin')
  assert.equal(global['Permissions-Policy'], 'camera=(self), microphone=(), geolocation=()')
})

test('API rewrites precede SPA fallback and avoid caching', () => {
  assert.equal(headers('/api/:path*')['Cache-Control'], 'no-store')
  assert.match(headers('/assets/:path*')['Cache-Control'], /immutable/)
  assert.equal(config.rewrites[0].destination, 'https://adomchoir-backend.onrender.com/health')
  assert.equal(config.rewrites[1].destination, 'https://adomchoir-backend.onrender.com/api/:path*')
  assert.equal(config.rewrites.at(-1).destination, '/index.html')
})
