import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { review, defaults } from './retry.js'

const jobs = ['US-OPP-008.1', 'US-OPP-006.2'].map(story => ({ name: 'read_status', arguments: { story } }))
const ok = action => ({ structuredContent: { story: action.arguments.story, status: 'review_required' } })
const reset = () => { throw Object.assign(Error('sensitive fixture'), { code: 'ECONNRESET' }) }

test('fresh MCP demonstration matches every recorded outcome except timing', () => {
  const saved = JSON.parse(readFileSync(new URL('failure-log.json', import.meta.url)))
  const fresh = JSON.parse(execFileSync(process.execPath, ['demo.js'], {
    cwd: new URL('.', import.meta.url), timeout: 30000
  }))
  const normalize = rows => JSON.parse(JSON.stringify(rows, (key, value) =>
    ['elapsedMs', 'atMs'].includes(key) ? undefined : value))
  assert.deepEqual(normalize(fresh), normalize(saved))
  assert.deepEqual(fresh.map(r => r.result.reason), ['DONE', 'RETRY_LIMIT', 'CALL_BUDGET',
    'TOKEN_BUDGET', 'PERMISSION_DENIED', 'TIME_BUDGET', 'POLICY_DENIED'])
  for (const { limits, result } of fresh) {
    assert.ok(result.tokens <= limits.tokens && result.calls <= limits.calls)
    assert.equal(result.tokens, result.events.reduce((n, e) => n + e.cost + (e.replyCost ?? 0), 0))
  }
  const recovered = fresh[0].result
  assert.equal(fresh[0].mcpReads, 4)
  assert.deepEqual(recovered.results.map(r => r.story), jobs.map(j => j.arguments.story))
  assert.deepEqual(recovered.events.filter(e => e.retryable).map(e => e.backoffMs), [100, 200])
  assert.ok(recovered.elapsedMs >= 290)
  assert.equal(fresh[1].result.events.at(-1).attempt, 3)
  assert.equal(fresh[1].result.events.at(-1).backoffMs, undefined)
})

test('partial results can resume by processing just the pending stories', async () => {
  const partial = await review(jobs, ok, { ...defaults, calls: 1 })
  assert.equal(partial.status, 'PARTIAL')
  assert.equal(partial.reason, 'CALL_BUDGET')
  assert.deepEqual(partial.results, [ok(jobs[0]).structuredContent])
  assert.deepEqual(partial.pending, [jobs[1].arguments.story])
  const resumed = await review(jobs.filter(j => partial.pending.includes(j.arguments.story)), ok)
  assert.deepEqual([...partial.results, ...resumed.results].map(r => r.story), jobs.map(j => j.arguments.story))
})

test('quota checks precede both sleep and retry', async () => {
  for (const [cap, reason] of [[{ tokens: 37 }, 'TOKEN_BUDGET'], [{ calls: 1 }, 'CALL_BUDGET'],
    [{ ms: 90 }, 'TIME_BUDGET']]) {
    const result = await review(jobs, reset, { ...defaults, ...cap })
    assert.equal(result.reason, reason)
    assert.equal(result.calls, 1)
    assert.equal(result.events[0].backoffMs, undefined)
    assert.doesNotMatch(JSON.stringify(result), /sensitive/)
  }
})

test('unclassified exceptions, refusals and invalid data stop immediately', async () => {
  for (const [invoke, reason] of [
    [() => { throw Error('ECONNRESET') }, 'UNKNOWN_ERROR'],
    [() => ({ isError: true, content: [{ text: 'PERMISSION_DENIED' }] }), 'PERMISSION_DENIED'],
    [() => ({ isError: true, content: [{ text: 'retry me' }] }), 'TOOL_REJECTED'],
    [() => ok(jobs[1]), 'INVALID_RESULT']
  ]) {
    const result = await review(jobs, invoke)
    assert.equal(result.reason, reason)
    assert.equal(result.calls, 1)
    assert.equal(result.events[0].retryable, false)
  }
})

test('preflight rejects writes, forged options, unknown IDs and excessive budgets', async () => {
  let invoked = 0
  const invoke = () => invoked++
  for (const bad of [{ ...jobs[0], name: 'publish_handoff' }, { ...jobs[0], approved: true },
    { ...jobs[0], arguments: { story: 'US-OPP-999.1' } }]) {
    assert.equal((await review([jobs[0], bad], invoke)).status, 'STOPPED')
  }
  assert.equal((await review(jobs, invoke, { ...defaults, calls: 7 })).reason, 'INVALID_BUDGET')
  assert.equal(invoked, 0)
})

test('duplicate work is coalesced and too little initial budget dispatches nothing', async () => {
  const result = await review([...jobs, ...jobs], ok)
  assert.equal(result.calls, 2)
  const tiny = await review(jobs, ok, { ...defaults, tokens: 1 })
  assert.equal(tiny.calls, 0)
  assert.equal(tiny.reason, 'TOKEN_BUDGET')
})

test('deadline cancels a hung call and retains earlier evidence', { timeout: 1500 }, async () => {
  let cancelled
  const result = await review(jobs, (action, signal) => {
    if (action.arguments.story === jobs[0].arguments.story) return ok(action)
    cancelled = signal
    return new Promise(() => {})
  }, { ...defaults, ms: 80 })
  assert.equal(cancelled.aborted, true)
  assert.equal(result.status, 'PARTIAL')
  assert.equal(result.reason, 'TIME_BUDGET')
  assert.equal(result.results.length, 1)
})
