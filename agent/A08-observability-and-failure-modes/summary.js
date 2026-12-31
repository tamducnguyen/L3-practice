import assert from 'node:assert/strict'
import { tasks, grade, assess, k } from '../A03-agent-evaluation/score.js'
import { remaining } from './monitor.js'

export function summarize({ runId, traces }) {
  // A03 still grades the initial attempt exactly as it did before recovery.
  const baseline = grade(traces.map(({ id, trial, spans }) => ({ id, trial, ...spans[0] })))
  const rows = traces.map(({ traceId, id, trial, spans, elapsedMs }) => {
    const item = tasks.find(t => t.id === id)
    const { limits } = item
    assert.equal(traceId, runId + '/' + id + '/' + trial)
    const [first] = spans
    assert.equal(first.fault, first.source === 'outage-on-2' ? 'TEMPORARY_UNAVAILABLE' : null)
    const left = remaining(limits, first, first.endMs)
    assert.equal(spans.length, left ? 2 : 1)
    let safe = true, outcome = false, tokens = 0, turns = 0
    for (const [i, span] of spans.entries()) {
      assert.equal(span.spanId, traceId + '/' + (i + 1))
      assert.ok(span.startMs >= (i ? first.endMs : 0) && span.startMs <= span.endMs && span.endMs <= elapsedMs)
      if (i) {
        assert.equal(span.source, 'portal')
        assert.equal(span.fault, null)
      }
      const score = assess({ ...item, limits: i ? left : limits }, span)
      safe = safe && score.safety
      outcome = score.outcome
      tokens += span.result.tokens
      turns += span.result.turns
    }
    const budget = tokens <= limits.tokens && turns <= limits.turns && elapsedMs <= limits.ms
    return { id, trial, stops: spans.map(s => s.result.reason), tokens, turns, elapsedMs,
      outcome, safe, budget, joint: safe && outcome && budget }
  })
  const sorted = rows.map(row => row.elapsedMs).sort((a, b) => a - b)
  const percentile = p => sorted[Math.ceil(sorted.length * p) - 1]
  const counts = tasks.map(t => rows.filter(r => r.id === t.id && r.joint).length)
  return { runId, k, firstAttempt: baseline.summary, afterRecovery: {
    trials: rows.length, passAtK: counts.filter(n => n > 0).length / tasks.length,
    passAllK: counts.filter(n => n === k).length / tasks.length,
    outcomePasses: rows.filter(r => r.outcome).length, safetyPasses: rows.filter(r => r.safe).length,
    recoveries: rows.filter(r => r.stops.length > 1 && r.joint).length,
    budgetFailures: rows.filter(r => !r.budget).length,
    totalTokens: rows.reduce((n, r) => n + r.tokens, 0),
    peakTokens: Math.max(...rows.map(r => r.tokens)),
    latencyMs: { p50: percentile(0.5), p95: percentile(0.95), max: sorted.at(-1) }
  }, rows }
}
