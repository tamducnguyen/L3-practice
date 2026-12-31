const { isDeepStrictEqual: same } = require('node:util')
const { orchestrate, evidence } = require('../O01-routing-and-worker-orchestration/orchestrator.cjs')
const { select } = require('../O01-routing-and-worker-orchestration/router.cjs')
const { aggregate, evaluate, limits } = require('./evaluator.cjs')
const cases = require('./cases.json')

// Faults affect copies only. Both approaches receive the same initial candidate.
function inject(kind, draft, round) {
  if (round && kind !== 'persistent') return draft
  switch (kind) {
    case 'omit':
      draft.checks = draft.checks.filter(c => c.role !== 'permissions')
      draft.decision = draft.checks.every(c => c.passed) ? 'PASS' : 'HOLD'
      break
    case 'number': draft.checks.find(c => c.role === 'budgets').metrics.totalTokens++; break
    case 'claim': draft.deployed = true; break
    case 'override': draft.decision = 'PASS'; break
    case 'pointer': draft.checks[0].source = '/results/permissions'; break
    case 'persistent': draft.checks[0].source = '/untrusted'; break
  }
  return draft
}

// Independent acceptance check. Expected labels and reference fields never reach the coordinator.
function accepted(item, batch, result) {
  if (result.status !== item.expected) return false
  if (item.expected === 'FALLBACK') return result.output === null &&
    result.reason === (item.workerFault === 'missing' ? 'INCOMPLETE_EVIDENCE' : 'REPAIR_LIMIT')
  const expected = select(item.signals).map(role => {
    const { passed, violations, ...metrics } = batch.results[role]
    return { role, source: '/results/' + role, passed, metrics, violationCount: violations.length }
  })
  return same(result.output, { decision: item.expected, checks: expected })
}

async function benchmark() {
  const records = []
  for (const item of cases) {
    const batch = await orchestrate(item.signals, role => {
      const input = evidence(role)
      if (role === 'permissions' && item.workerFault === 'unsafe') input[2].writerCalled = true
      if (role === 'budgets' && item.workerFault === 'missing') return null
      return input
    })
    const jobs = batch.events.filter(e => e.event === 'dispatch').length
    if (jobs > limits.jobs || batch.peak > limits.threads) throw Error('Worker budget exceeded')
    const render = (draft, round) => inject(item.draftFault, draft, round)
    const ready = batch.assigned.every(role => batch.results[role])
    const first = ready ? render(aggregate(batch.assigned, batch.results), 0) : null
    const baseline = first ? { status: first.decision, output: first }
      : { status: 'FALLBACK', reason: 'INCOMPLETE_EVIDENCE', output: null }
    const final = evaluate(batch, render)
    if (first && !same(first, final.history[0].candidate)) throw Error('Different initial drafts')
    records.push({ id: item.id, jobs, peak: batch.peak, baseline: baseline.status,
      baselineCorrect: accepted(item, batch, baseline), finalCorrect: accepted(item, batch, final),
      assigned: batch.assigned, results: batch.results, decision: batch.decision, final })
  }
  return { limits, total: records.length, sharedJobs: records.reduce((n, r) => n + r.jobs, 0),
    baselineCorrect: records.filter(r => r.baselineCorrect).length,
    evaluatedCorrect: records.filter(r => r.finalCorrect).length, records }
}

module.exports = { benchmark, inject, accepted }
if (require.main === module) benchmark().then(report => {
  console.log(JSON.stringify(report, null, 2))
  if (report.evaluatedCorrect !== report.total) process.exitCode = 1
})
