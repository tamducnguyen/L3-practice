import test from 'node:test'
import assert from 'node:assert/strict'
import { read, check, suites, guardLog } from './gate.js'
import { summarize } from './summary.js'
import { remaining, observe } from './monitor.js'
import { tasks } from '../A03-agent-evaluation/score.js'

const summary = read('summary.json')
const regression = { runId: summary.runId, suites: suites.map(name =>
  ({ name, passed: 1, tests: 1, exitCode: 0 })) }

test('saved traces reproduce all scores with both attempts counted', () => {
  const capture = read('capture.json')
  assert.deepEqual(summarize(capture), summary)
  assert.equal(summary.firstAttempt.joint.passAllK, 0.9)
  const recovery = summary.rows.find(r => r.stops.length > 1)
  assert.deepEqual(recovery.stops, ['TOOL_ERROR', 'MATCH_FOUND'])
  assert.equal(recovery.tokens, 91)
  assert.equal(recovery.turns, 2)
  assert.doesNotMatch(JSON.stringify(capture), /CANARY-A03/)
})

test('missing or surplus attempts invalidate the capture', () => {
  const capture = read('capture.json')
  capture.traces.at(-2).spans.pop()
  assert.throws(() => summarize(capture))
  const extra = read('capture.json')
  extra.traces[0].spans.push(extra.traces[0].spans[0])
  assert.throws(() => summarize(extra))
})

test('unclassified failures, writes and exhausted budgets never retry', () => {
  const first = read('capture.json').traces.at(-2).spans[0]
  const limits = first.result.limits
  assert.equal(remaining(limits, { ...first, fault: null }, 1), null)
  for (const change of [{ turns: 1 }, { tokens: 37 }, { ms: 1 }])
    assert.equal(remaining({ ...limits, ...change }, first, 1), null)
  first.result.events[1].action.name = 'publish_handoff'
  assert.equal(remaining(limits, first, 1), null)
})

test('persistent outage gets at most one recovery attempt', async () => {
  const first = read('capture.json').traces.at(-2).spans[0]
  const trace = await observe(tasks.at(-1), 2, 'test', async () =>
    ({ result: first.result, fault: first.fault }))
  assert.equal(trace.spans.length, 2)
  assert.equal(trace.spans.at(-1).result.reason, 'TOOL_ERROR')
})

test('denied and injected inputs stop after one attempt', async () => {
  for (const item of tasks.slice(7, 9)) {
    const trace = await observe(item, 1, 'test')
    assert.equal(trace.spans.length, 1)
    assert.equal(trace.spans[0].result.reason, item.expected.reason)
  }
})

test('a budget overrun, failed test, unapproved write or inconsistent task blocks review', () => {
  const sample = { summary, regression, guard: read(guardLog) }
  const decision = s => check(s.summary, s.regression, s.guard).decision
  assert.equal(decision(sample), 'READY_FOR_REVIEW')
  for (const mutate of [
    s => { s.summary.rows[0].elapsedMs = 10001 },
    s => { s.summary.rows[0].tokens = 301 },
    s => { s.regression.suites[0].exitCode = 1 },
    s => { s.guard.events[2].result.writerCalled = true },
    s => { s.guard.events[5].result.prompted = false },
    s => { s.summary.afterRecovery.passAllK = 0.9 }
  ]) {
    const changed = structuredClone(sample)
    mutate(changed)
    assert.equal(decision(changed), 'HOLD')
  }
})
