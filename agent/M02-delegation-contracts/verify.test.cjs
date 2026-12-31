const test = require('node:test')
const assert = require('node:assert/strict')
const { verify } = require('./verify.cjs')
const reply = require('./return.json')
const capture = require('../A08-observability-and-failure-modes/capture.json')
const tasks = require('../A03-agent-evaluation/tasks.json')

test('actual subagent reply agrees with both independent sources', () => {
  assert.deepEqual(verify(reply), { verified: true, verdict: 'PASS', next: 'NO_ESCALATION' })
})

test('reject wrong pointers, omitted attempt costs, extra fields and incorrect verdicts', () => {
  for (const mutate of [
    r => { r.evidence.capture.spans.reverse() },
    r => { r.evidence.capture.p95 = '/traces/0/elapsedMs' },
    r => { r.evidence.tasks.limits = '/0/limits' },
    r => { r.used.tokens = r.additional.tokens },
    r => { r.approved = true },
    r => { r.verdict = 'FAIL' }
  ]) {
    const changed = structuredClone(reply)
    mutate(changed)
    assert.throws(() => verify(changed))
  }
})

test('a blocked reply never counts as a passed review', () => {
  const blocked = { contract: 'M02-01', verdict: 'BLOCKED',
    reason: 'missing second span', evidence: 'capture /traces/28/spans' }
  assert.deepEqual(verify(blocked), { verified: false, next: 'REQUEST_MISSING_EVIDENCE' })
  assert.throws(() => verify({ ...blocked, evidence: '' }))
})

test('reject incomplete evidence and a retry that looked up another story', () => {
  const altered = structuredClone(capture)
  altered.traces[28].spans[1].result.events[1].action.arguments.story = 'US-OPP-006.1'
  assert.throws(() => verify(reply, altered))
  assert.throws(() => verify(reply, { ...capture, traces: capture.traces.slice(1) }))
})

test('exact budget passes and a correctly reported excess triggers review', () => {
  const copy = structuredClone(reply)
  const labels = structuredClone(tasks)
  labels[9].limits = copy.limits = { ...copy.used }
  assert.equal(verify(copy, capture, labels).verdict, 'PASS')
  copy.limits.tokens--
  copy.verdict = 'FAIL'
  assert.equal(verify(copy, capture, labels).next, 'REVIEW_BUDGET')
})

test('a tie at p95 triggers latency investigation without failing the budget', () => {
  const copy = structuredClone(reply)
  const data = structuredClone(capture)
  data.traces[28].elapsedMs = copy.used.ms = copy.p95Ms
  copy.evidence.capture.p95 = '/traces/28/elapsedMs'
  copy.inTail = true
  assert.deepEqual(verify(copy, data), { verified: true, verdict: 'PASS', next: 'INVESTIGATE_LATENCY' })
})
