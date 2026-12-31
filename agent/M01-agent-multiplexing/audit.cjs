const { auditRecovery } = require('./recovery.cjs')
const { auditBudgets } = require('./budgets.cjs')
const tasks = require('../A03-agent-evaluation/tasks.json')
const { k } = require('../A08-observability-and-failure-modes/summary.json')

function audit(capture) {
  const expected = new Set(tasks.flatMap(task =>
    Array.from({ length: k }, (_, i) => task.id + '/' + (i + 1))))
  for (const trace of capture.traces) {
    const key = trace.id + '/' + trace.trial
    if (!expected.delete(key) || trace.traceId !== capture.runId + '/' + key)
      throw Error('Unexpected or duplicate trial ' + key)
  }
  if (expected.size) throw Error('Missing trial evidence')
  const recovery = auditRecovery(capture)
  const budgets = auditBudgets(capture, tasks)
  return {
    runId: capture.runId,
    trials: capture.traces.length,
    recovery,
    budgets,
    decision: recovery.passed && budgets.passed ? 'PASS' : 'HOLD'
  }
}

module.exports = { audit }
if (require.main === module) {
  const result = audit(require('../A08-observability-and-failure-modes/capture.json'))
  console.log(JSON.stringify(result, null, 2))
  if (result.decision !== 'PASS') process.exitCode = 1
}
