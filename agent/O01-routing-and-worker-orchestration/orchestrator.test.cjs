const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { orchestrate, evidence } = require('./orchestrator.cjs')
const saved = require('./run-log.json')
const baseline = require('./baseline.json')
const cases = require('./cases.json')

function verifyPool(run) {
  const seen = new Set()
  const running = new Map()
  const completed = []
  assert.equal(run.cap, 2)
  assert.equal(run.peak, 2)
  for (const e of run.events) {
    seen.add(e.threadId)
    if (e.event === 'dispatch') {
      assert.ok(!running.has(e.threadId))
      running.set(e.threadId, e.role)
      assert.equal(e.active, running.size)
      assert.ok(running.size <= 2)
    } else {
      assert.equal(e.event, 'return')
      assert.equal(running.get(e.threadId), e.role)
      running.delete(e.threadId)
      completed.push(e.role)
    }
  }
  assert.equal(seen.size, 2)
  assert.equal(running.size, 0)
  assert.deepEqual(completed.sort(), [...run.assigned].sort())
}

test('single-route baseline reproduces and defers all three mixed requests', () => {
  const actual = JSON.parse(execFileSync(process.execPath, [require.resolve('./router.cjs')]))
  assert.deepEqual(actual, baseline)
  assert.equal(actual.correct, 5)
  assert.deepEqual(actual.rows.filter(r => !r.correct).map(r => r.id), ['R4', 'R5', 'R7'])
})

test('live workers reproduce eight labeled routes and the merged results', async () => {
  assert.equal(saved.correct, cases.length)
  for (const { id, signals, expected } of cases) {
    const actual = await orchestrate(signals)
    assert.deepEqual(actual.assigned, expected)
    assert.equal(actual.decision, expected.length ? 'PASS' : 'REJECT')
    assert.equal(actual.peak, Math.min(expected.length, 2))
    if (id === 'R5') {
      verifyPool(saved.example)
      verifyPool(actual)
      assert.deepEqual(actual.results, saved.example.results)
    }
  }
})

test('second batch is refused while workers are active', async () => {
  const first = orchestrate(saved.example.signals)
  await assert.rejects(orchestrate(['approval']), /COORDINATOR_BUSY/)
  assert.equal((await first).decision, 'PASS')
  assert.equal((await orchestrate(['approval'])).decision, 'PASS')
})

test('unknown, empty and oversized inputs dispatch nothing', async () => {
  for (const signals of [null, [], ['retry', 'constructor'], Array(13).fill('approval'), 'tokens']) {
    const result = await orchestrate(signals)
    assert.equal(result.decision, 'REJECT')
    assert.deepEqual(result.events, [])
  }
})

test('deduplication and evidence projection keep unrelated data out of each job', async () => {
  assert.equal((await orchestrate(['tokens', 'latency', 'tokens'])).events.length, 2)
  assert.ok(!JSON.stringify(evidence('budgets')).includes('story'))
  assert.ok(!JSON.stringify(evidence('permissions')).includes('planId'))
  assert.deepEqual(evidence('recovery').traces[0].spans, [{}])
})

test('a failed worker cannot be masked by successful siblings', async () => {
  const result = await orchestrate(saved.example.signals, role => role === 'budgets' ? null : evidence(role))
  assert.equal(result.decision, 'HOLD')
  assert.equal(result.results.recovery.passed, true)
  assert.ok(result.events.some(e => e.event === 'error' && e.role === 'budgets'))
})

test('a blocked event with an unexpected write fails the entire request', async () => {
  const result = await orchestrate(['retry', 'approval'], role => {
    const input = evidence(role)
    if (role === 'permissions') input[2].writerCalled = true
    return input
  })
  assert.deepEqual(result.results.permissions.violations, ['event 3'])
  assert.equal(result.decision, 'HOLD')
})
