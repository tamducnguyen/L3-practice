const { orchestrate } = require('./orchestrator.cjs')
const cases = require('./cases.json')
const { isDeepStrictEqual: equal } = require('node:util')

async function main() {
  const rows = []
  let example
  for (const { id, signals, expected } of cases) {
    const run = await orchestrate(signals)
    const correct = equal(run.assigned, expected) && run.decision === (expected.length ? 'PASS' : 'REJECT')
    rows.push({ id, mode: run.mode, assigned: run.assigned, correct })
    if (id === 'R5') example = { id, signals, ...run }
  }
  console.log(JSON.stringify({ correct: rows.filter(r => r.correct).length, total: rows.length, rows, example }, null, 2))
  if (rows.some(row => !row.correct)) process.exitCode = 1
}
main().catch(() => { console.error('Demo failed'); process.exitCode = 1 })
