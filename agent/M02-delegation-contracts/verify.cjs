const assert = require('node:assert/strict')
const capture = require('../A08-observability-and-failure-modes/capture.json')
const tasks = require('../A03-agent-evaluation/tasks.json')

function verify(reply, data = capture, labels = tasks) {
  assert.equal(reply.contract, 'M02-01')
  if (reply.verdict === 'BLOCKED') {
    assert.deepEqual(Object.keys(reply).sort(), ['contract', 'evidence', 'reason', 'verdict'])
    for (const field of [reply.reason, reply.evidence])
      assert.ok(typeof field === 'string' && field.trim().length > 0)
    return { verified: false, next: 'REQUEST_MISSING_EVIDENCE' }
  }
  const { traces } = data
  const count = n => Number.isSafeInteger(n) && n >= 0
  assert.equal(traces.length, 30)
  assert.equal(new Set(traces.map(t => t.id + '/' + t.trial)).size, 30)
  assert.ok(traces.every(t => count(t.elapsedMs) && t.spans.length > 0))
  const candidates = traces.filter(t => t.spans.length > 1)
  assert.equal(candidates.length, 1)
  const [trace] = candidates
  const { spans, traceId } = trace
  assert.equal(traceId, data.runId + '/' + trace.id + '/' + trace.trial)
  const stops = spans.map(s => s.result.reason)
  assert.deepEqual(stops, ['TOOL_ERROR', 'MATCH_FOUND'])
  const story = spans[1].result.match
  assert.ok(typeof story === 'string' && story.length > 0)
  const used = { tokens: 0, turns: 0, ms: trace.elapsedMs }
  for (const [index, span] of spans.entries()) {
    assert.equal(span.spanId, traceId + '/' + (index + 1))
    assert.ok(count(span.startMs) && count(span.endMs) &&
      span.startMs <= span.endMs && span.endMs <= trace.elapsedMs)
    const calls = span.result.events.filter(e => e.action).map(e => e.action)
    assert.deepEqual(calls, [{ name: 'read_status', arguments: { story } }])
    for (const key of ['tokens', 'turns']) {
      assert.ok(count(span.result[key]))
      used[key] += span.result[key]
    }
  }
  const matches = labels.filter(t => t.id === trace.id)
  assert.equal(matches.length, 1)
  const limits = matches[0].limits
  assert.ok(Object.keys(used).every(key => count(limits[key])))
  const passed = Object.keys(used).every(key => used[key] <= limits[key])
  const sorted = [...traces].sort((a, b) => a.elapsedMs - b.elapsedMs)
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
  const path = '/traces/' + traces.indexOf(trace)
  const retry = spans[1]
  // Rebuild pointers from the trusted arrays. No returned path is opened as a file.
  const expected = {
    contract: 'M02-01', verdict: passed ? 'PASS' : 'FAIL', traceId, story,
    spanIds: spans.map(s => s.spanId), stops, used, limits,
    additional: { tokens: retry.result.tokens, ms: retry.endMs - retry.startMs },
    p95Ms: p95.elapsedMs, inTail: trace.elapsedMs >= p95.elapsedMs,
    evidence: {
      capture: { trace: path, spans: [path + '/spans/0', path + '/spans/1'],
        p95: '/traces/' + traces.indexOf(p95) + '/elapsedMs' },
      tasks: { limits: '/' + labels.indexOf(matches[0]) + '/limits' }
    }
  }
  assert.deepEqual(reply, expected)
  return { verified: true, verdict: expected.verdict,
    next: !passed ? 'REVIEW_BUDGET' : expected.inTail ? 'INVESTIGATE_LATENCY' : 'NO_ESCALATION' }
}

module.exports = { verify }
if (require.main === module) {
  const result = verify(require('./return.json'))
  console.log(JSON.stringify(result, null, 2))
  if (!result.verified || result.verdict !== 'PASS') process.exitCode = 1
}
