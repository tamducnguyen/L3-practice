const test = require('node:test')
const assert = require('node:assert/strict')
const { audit } = require('./audit.cjs')
const capture = require('../A08-observability-and-failure-modes/capture.json')

test('merged audits reproduce the recorded decision without modifying the source', () => {
  const copy = structuredClone(capture)
  const result = audit(copy)
  assert.deepEqual(copy, capture)
  assert.deepEqual(result, require('./merged-result.json'))
  assert.equal(result.decision, 'PASS')
})

test('dropping or duplicating a trial cannot conceal an incident', () => {
  const changed = structuredClone(capture)
  changed.traces.pop()
  assert.throws(() => audit(changed), /Missing trial/)
  changed.traces.push(changed.traces[0])
  assert.throws(() => audit(changed), /duplicate trial/)
})

test('a successful recovery still fails the combined check if it runs over time', () => {
  const changed = structuredClone(capture)
  changed.traces.find(t => t.spans.length === 2).elapsedMs = 10001
  const result = audit(changed)
  assert.equal(result.budgets.passed, false)
  assert.equal(result.decision, 'HOLD')
})
