const routes = new Map([
  ['retry', 'recovery'], ['latency', 'budgets'], ['tokens', 'budgets'], ['approval', 'permissions']
])

// Inputs are typed signals from a QA review form. Reject the entire request on unknown input.
function select(signals) {
  if (!Array.isArray(signals) || !signals.length || signals.length > 12 ||
      !Array.from(signals).every(s => routes.has(s))) return []
  return [...new Set(signals.map(s => routes.get(s)))]
}

function simple(signals) {
  const roles = select(signals)
  if (!roles.length) return { mode: 'REJECT', assigned: [] }
  if (roles.length > 1) return { mode: 'MANUAL_REVIEW', assigned: [] }
  return { mode: 'DIRECT', assigned: roles }
}

module.exports = { simple, select }
if (require.main === module) {
  const rows = require('./cases.json').map(({ id, signals, expected }) => {
    const route = simple(signals)
    return { id, ...route, correct: JSON.stringify(route.assigned) === JSON.stringify(expected) }
  })
  console.log(JSON.stringify({ correct: rows.filter(r => r.correct).length, total: rows.length, rows }, null, 2))
}
