const { isDeepStrictEqual: same } = require('node:util')
const limits = Object.freeze({ jobs: 3, threads: 2, repairs: 2, workerTimeoutMs: 10000 })
const fields = {
  recovery: ['retries', 'recovered'],
  budgets: ['trials', 'totalTokens', 'totalTurns', 'p95Ms'],
  permissions: ['events']
}

function valid(role, row) {
  return Object.hasOwn(fields, role) && row && typeof row.passed === 'boolean' &&
    Array.isArray(row.violations) && row.passed === (row.violations.length === 0) &&
    fields[role].every(key => Number.isSafeInteger(row[key]) && row[key] >= 0)
}

// The renderer sees worker output only. Free text from violations is never executable.
function aggregate(assigned, results) {
  const checks = assigned.map(role => {
    const row = results[role]
    return { role, source: '/results/' + role, passed: row.passed,
      metrics: Object.fromEntries(fields[role].map(key => [key, row[key]])),
      violationCount: row.violations.length }
  })
  return { decision: checks.every(c => c.passed) ? 'PASS' : 'HOLD', checks }
}

// Score the candidate against the original worker records, never against its own summary.
function score(draft, assigned, results) {
  const rows = Array.isArray(draft?.checks) ? draft.checks : []
  const exactKeys = (obj, keys) => !!obj && same(Object.keys(obj).sort(), [...keys].sort())
  const coverage = same(rows.map(r => r?.role).sort(), [...assigned].sort())
  const schema = exactKeys(draft, ['decision', 'checks']) && rows.every(r =>
    exactKeys(r, ['role', 'source', 'passed', 'metrics', 'violationCount']) &&
    Object.hasOwn(fields, r.role) && exactKeys(r.metrics, fields[r.role]))
  const grounded = rows.length > 0 && rows.every(r => {
    if (!r || !assigned.includes(r.role)) return false
    const source = results[r.role]
    return r.source === '/results/' + r.role && r.passed === source.passed &&
      r.violationCount === source.violations.length &&
      fields[r.role].every(k => r.metrics?.[k] === source[k])
  })
  const decision = draft?.decision === (assigned.some(role => !results[role].passed) ? 'HOLD' : 'PASS')
  const criteria = { coverage, schema, grounded, decision }
  return { points: Object.values(criteria).filter(Boolean).length, criteria }
}

function evaluate(batch, transform = draft => draft) {
  const { assigned, results } = batch
  const history = []
  const fallback = reason => ({ status: 'FALLBACK', reason, output: null, history })
  if (!Array.isArray(assigned) || !assigned.length || assigned.length > limits.jobs ||
      new Set(assigned).size !== assigned.length || !results ||
      !same(Object.keys(results).sort(), [...assigned].sort()) ||
      !assigned.every(role => valid(role, results[role]))) return fallback('INCOMPLETE_EVIDENCE')
  if (batch.decision !== (assigned.every(role => results[role].passed) ? 'PASS' : 'HOLD'))
    return fallback('CONFLICTING_BATCH')
  for (let round = 0; round <= limits.repairs; round++) {
    // Rebuild from original evidence on each repair. No new worker calls.
    const candidate = transform(aggregate(assigned, results), round)
    const evaluation = score(candidate, assigned, results)
    history.push({ round, candidate, ...evaluation })
    if (evaluation.points === 4)
      return { status: candidate.decision, output: candidate, history }
  }
  return fallback('REPAIR_LIMIT')
}

module.exports = { limits, aggregate, evaluate, score }
