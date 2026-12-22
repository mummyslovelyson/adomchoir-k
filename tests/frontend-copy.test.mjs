import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { activityText } from '../src/lib/activityText.js'

test('the frontend has no long dash separators or placeholders', () => {
  const files = ['index.html']
  for (const dir of ['src', 'public']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (/\.(jsx?|tsx?|css|html|json|svg|webmanifest)$/.test(file)) files.push(dir + '/' + file)
    }
  }
  for (const file of files) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /[\u2012-\u2015]|&(?:[mn]dash|#821[0-3]|#x201[2-5]);|\\u201[2-5]/i, file)
  }
})

test('older audit messages display cleanly and keep ordinary hyphens', () => {
  assert.equal(activityText('2026-12-22 09:00\u201310:00'), '2026-12-22 09:00 to 10:00')
  assert.equal(activityText('Login \u2014 member'), 'Login member')
  assert.equal(activityText(null), null)
})
