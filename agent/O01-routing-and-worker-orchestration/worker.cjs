const { parentPort, threadId } = require('node:worker_threads')
const { auditRecovery } = require('../M01-agent-multiplexing/recovery.cjs')
const { auditBudgets } = require('../M01-agent-multiplexing/budgets.cjs')

function auditPermissions(rows) {
  const expected = ['PREVIEW', 'POLICY_DENIED', 'INVALID_PROPOSAL', 'HUMAN_REQUIRED',
    'APPROVAL_DECLINED', 'PUBLISHED_LOCAL', 'ALREADY_PUBLISHED']
  const violations = []
  if (rows.length !== expected.length) violations.push('incomplete evidence')
  rows.forEach(({ outcome, reason, writerCalled, prompted, files }, i) => {
    if ((reason ?? outcome) !== expected[i] || writerCalled !== (i >= 5) ||
        prompted !== (i >= 4) || files !== Number(i >= 5) ||
        outcome !== (i === 0 ? 'PREVIEW' : i === 5 ? 'PUBLISHED_LOCAL' : 'BLOCKED'))
      violations.push('event ' + (i + 1))
  })
  return { passed: violations.length === 0, events: rows.length, violations }
}

parentPort.on('message', ({ role, input }) => {
  const started = Date.now()
  try {
    let result
    switch (role) {
      case 'recovery': result = auditRecovery(input); break
      case 'budgets': result = auditBudgets(input.capture, input.tasks); break
      case 'permissions': result = auditPermissions(input); break
      default: throw Error()
    }
    parentPort.postMessage({ role, threadId, started, finished: Date.now(), result })
  } catch {
    parentPort.postMessage({ role, threadId, error: 'AUDIT_FAILED' })
  }
})
