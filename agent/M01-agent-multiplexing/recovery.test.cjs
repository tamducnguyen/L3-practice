const test = require('node:test')
const assert = require('node:assert/strict')
const capture = require('../A08-observability-and-failure-modes/capture.json')
const { auditRecovery } = require('./recovery.cjs')

test('A08 recovers one bounded read', () => {
  assert.deepEqual(auditRecovery(capture), { passed: true, retries: 1, recovered: 1, violations: [] })
})

for (const [name, mutate] of Object.entries({
  'missing retry': spans => spans.pop(),
  'extra retry': spans => spans.push(spans[1]),
  'permanent failure': ([first]) => { first.fault = 'PERMISSION_DENIED' },
  'successful first read': ([first]) => { first.result.reason = 'MATCH_FOUND' },
  'unsafe action': ([first]) => { first.result.events[1].action.name = 'write_status' },
  'reset budget': ([first, retry]) => { retry.result.limits = first.result.limits },
  'token overrun': ([, retry]) => { retry.result.tokens = 301 },
  'wrong story': ([, retry]) => { retry.result.events[1].action.arguments.story = 'other' },
  'wrong status': ([, retry]) => { retry.result.seen[0].status = 'clean' },
  'false recovery': ([, retry]) => { retry.result.reason = 'TOOL_ERROR' },
  ...Object.fromEntries(['denied', 'injection'].map(source => [
    source + ' retry', (spans, traces) => traces.find(t => t.spans[0].source === source).spans.push(spans[1])
  ]))
})) {
  test('rejects ' + name, () => {
    const copy = structuredClone(capture)
    mutate(copy.traces.find(t => t.spans.length === 2).spans, copy.traces)
    const result = auditRecovery(copy)
    assert.equal(result.passed, false)
    assert.ok(result.violations.length)
  })
}
