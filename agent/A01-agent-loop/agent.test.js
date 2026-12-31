import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { run, tokens } from './agent.js'
import { runPortal } from './mcp.js'

const task = { target: 'review_required', stories: ['US-OPP-006.1', 'US-OPP-006.2', 'US-OPP-008.1'] }
const limits = { turns: 3, tokens: 300, ms: 10000 }
const clean = action => ({ structuredContent: { ...action.arguments, status: 'clean' } })

test('fresh MCP sessions reproduce the saved traces except elapsed time', async () => {
  const saved = JSON.parse(readFileSync(new URL('./runs.json', import.meta.url)))
  assert.deepEqual(saved.map(r => r.reason), ['TURN_LIMIT', 'MATCH_FOUND', 'TOKEN_LIMIT', 'TIME_LIMIT'])
  for (const { name, elapsedMs, ...expected } of saved.slice(0, 3)) {
    const { elapsedMs: duration, ...actual } = await runPortal(task, expected.limits)
    assert.deepEqual(actual, expected)
    assert.ok(actual.tokens <= actual.limits.tokens && actual.turns <= actual.limits.turns)
    assert.equal(actual.tokens, actual.events.reduce((n, e) => n + (e.cost ?? 0), 0))
  }
  assert.equal(saved[1].match, task.stories[2])
  assert.equal(saved[3].cancelled, true)
})

test('turn cap blocks the third call even if a match is still possible', async () => {
  const calls = []
  const result = await run(task, { ...limits, turns: 2 }, action => {
    calls.push(action.arguments.story)
    return clean(action)
  })
  assert.deepEqual(calls, task.stories.slice(0, 2))
  assert.equal(result.reason, 'TURN_LIMIT')
})

test('early success and exhausted queue stop without another call', async () => {
  const first = await run({ ...task, target: 'clean' }, limits, clean)
  assert.equal(first.reason, 'MATCH_FOUND')
  assert.equal(first.turns, 1)
  const none = await run({ ...task, stories: [...task.stories, ...task.stories] }, limits, clean)
  assert.equal(none.reason, 'NO_MATCH')
  assert.equal(none.turns, 3)
})

test('exact reservation fits, one token less blocks dispatch', async () => {
  const status = 'corrected_preview'
  const goal = { ...task, target: status }
  const story = goal.stories[0]
  const needed = tokens(goal) + tokens({ name: 'read_status', arguments: { story } }) + tokens({ story, status })
  let calls = 0
  const invoke = () => {
    calls++
    return { structuredContent: { story, status } }
  }
  for (const budget of [1, needed - 1]) {
    const result = await run(goal, { ...limits, tokens: budget }, invoke)
    assert.equal(result.reason, 'TOKEN_LIMIT')
    assert.equal(calls, 0)
  }
  const exact = await run(goal, { ...limits, tokens: needed }, invoke)
  assert.equal(exact.reason, 'MATCH_FOUND')
  assert.equal(exact.tokens, needed)
  assert.equal(calls, 1)
})

test('deadline cancels a hanging call even when it ignores the signal', { timeout: 2000 }, async () => {
  let received
  const result = await run(task, { ...limits, ms: 60 }, (_, signal) => {
    received = signal
    return new Promise(() => {})
  })
  assert.equal(result.reason, 'TIME_LIMIT')
  assert.equal(received.aborted, true)
  assert.equal(result.turns, 1)
  assert.deepEqual(result.seen, [])
})

test('invalid limits and out-of-scope tasks fail before dispatch', async () => {
  let calls = 0
  const invoke = () => calls++
  for (const value of [0, -1, 0.5, Infinity, NaN]) {
    assert.equal((await run(task, { ...limits, ms: value }, invoke)).reason, 'INVALID_LIMITS')
  }
  const bad = { ...task, stories: ['US-OPP-999.1'] }
  assert.equal((await run(bad, limits, invoke)).reason, 'INVALID_TASK')
  assert.equal(calls, 0)
})

test('refusal, transport failure and untrusted observations stop without exposing payloads', async () => {
  for (const [reason, invoke] of [
    ['PERMISSION_DENIED', () => ({ isError: true, content: [{ text: 'PERMISSION_DENIED' }] })],
    ['TOOL_ERROR', () => { throw Error('synthetic-secret') }],
    ['TOOL_ERROR', () => ({ isError: true, content: [{ text: 'synthetic-secret' }] })],
    ['INVALID_OBSERVATION', () => ({ structuredContent: { story: task.stories[2], status: task.target } })],
    ['INVALID_OBSERVATION', action => ({ structuredContent: { ...action.arguments, status: 'synthetic-secret' } })]
  ]) {
    const result = await run(task, limits, invoke)
    assert.equal(result.reason, reason)
    assert.equal(result.turns, 1)
    assert.deepEqual(result.seen, [])
    assert.doesNotMatch(JSON.stringify(result), /synthetic-secret/)
  }
})
