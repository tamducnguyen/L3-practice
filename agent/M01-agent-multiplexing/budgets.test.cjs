const test = require('node:test')
const assert = require('node:assert/strict')
const { auditBudgets } = require('./budgets.cjs')
const capture = require('../A08-observability-and-failure-modes/capture.json')
const tasks = require('../A03-agent-evaluation/tasks.json')

test('A08 costs and nearest-rank latency include the recovery trial', () => {
  assert.deepEqual(auditBudgets(capture, tasks), {
    passed: true, trials: 30, totalTokens: 1906, totalTurns: 37, p95Ms: 410, violations: []
  })
})

test('attempts individually within the original caps can exceed them together', () => {
  const copy = structuredClone(capture)
  const trace = copy.traces.find(t => t.spans.length > 1)
  const { limits } = tasks.find(t => t.id === trace.id)
  const retry = trace.spans[1].result
  retry.tokens = limits.tokens
  retry.turns = limits.turns
  retry.limits = { tokens: 9999, turns: 9999 }
  const report = auditBudgets(copy, tasks)
  assert.equal(report.passed, false)
  assert.deepEqual(report.violations.map(v => v.metric), ['tokens', 'turns'])
})

test('wall time includes overhead and allows exact equality', () => {
  const copy = structuredClone(capture)
  const trace = copy.traces[0]
  trace.elapsedMs = tasks.find(t => t.id === trace.id).limits.ms
  assert.equal(auditBudgets(copy, tasks).passed, true)
  trace.elapsedMs++
  const report = auditBudgets(copy, tasks)
  assert.equal(report.passed, false)
  assert.equal(report.violations[0].metric, 'ms')
})

test('missing or invalid measurements fail closed', () => {
  assert.equal(auditBudgets({ traces: [] }, tasks).passed, false)
  const copy = structuredClone(capture)
  copy.traces[0].spans[0].result.tokens = -1
  assert.equal(auditBudgets(copy, tasks).passed, false)
})
