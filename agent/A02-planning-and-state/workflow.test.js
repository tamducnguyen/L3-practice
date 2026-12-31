import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execute, plan } from './workflow.js'

const fresh = () => mkdtemp(join(tmpdir(), 'a02-test-'))
const load = async name => JSON.parse(await readFile(new URL('./evidence/' + name, import.meta.url)))
const silent = () => {}
const statePath = dir => join(dir, 'state.json')

test('live process interruption, restart and replay agree with recorded MCP events', () => {
  const trace = JSON.parse(execFileSync(process.execPath, ['demo.js'], {
    cwd: new URL('.', import.meta.url), encoding: 'utf8', timeout: 90000
  }))
  return load('run-log.json').then(saved => {
    const events = list => list.map(({ pid, ...event }) => event)
    for (const stage of ['first', 'resumed', 'replay'])
      assert.deepEqual(events(trace[stage]), events(saved[stage]))
  })
})

test('saved checkpoint resumes with exactly one read and preserves the finding', async () => {
  const dir = await fresh()
  const state = await load('interrupted.json')
  await writeFile(statePath(dir), JSON.stringify(state))
  const seen = []
  const result = await execute(dir, silent, async task => {
    seen.push(...task.stories)
    return { events: [], reason: 'NO_MATCH', seen: [{ story: task.stories[0], status: 'clean' }] }
  })
  assert.deepEqual(seen, [plan.steps[2].story])
  assert.deepEqual(result, await load('state.json'))
})

test('failed tool leaves the last successful checkpoint intact', async () => {
  const dir = await fresh()
  let calls = 0
  await assert.rejects(execute(dir, silent, async task => {
    if (++calls === 2) return { events: [], reason: 'TIME_LIMIT' }
    return { events: [], reason: 'NO_MATCH', seen: [{ story: task.stories[0], status: 'clean' }] }
  }), /TIME_LIMIT/)
  const saved = JSON.parse(await readFile(statePath(dir)))
  assert.equal(saved.next, 'S2')
  assert.equal(saved.done.length, 1)
  const retried = []
  await assert.rejects(execute(dir, silent, async task => {
    retried.push(...task.stories)
    return { events: [], reason: 'PERMISSION_DENIED' }
  }), /PERMISSION_DENIED/)
  assert.deepEqual(retried, [plan.steps[1].story])
  assert.deepEqual(JSON.parse(await readFile(statePath(dir))), saved)
})

test('corrupt state, changed plan, skipped step or altered finding blocks all reads', async () => {
  const dir = await fresh()
  const state = await load('interrupted.json')
  for (const [raw, error] of [
    ['{', /INVALID_STATE/],
    [JSON.stringify({ ...state, planHash: 'different' }), /PLAN_MISMATCH/],
    [JSON.stringify({ ...state, next: null }), /INVALID_STATE/],
    [JSON.stringify({ ...state, done: state.done.slice(1) }), /INVALID_STATE/],
    [JSON.stringify({ ...state, reviewQueue: [] }), /INVALID_STATE/]
  ]) {
    await writeFile(statePath(dir), raw)
    await assert.rejects(execute(dir, silent, () => assert.fail('unexpected tool invocation')), error)
    assert.equal(await readFile(statePath(dir), 'utf8'), raw)
  }
})

test('orphan temporary file is ignored and a mismatched reply is never committed', async () => {
  const dir = await fresh()
  await writeFile(statePath(dir) + '.orphan.tmp', 'partial')
  await assert.rejects(execute(dir, silent, async () => ({
    events: [], reason: 'NO_MATCH', seen: [{ story: plan.steps[1].story, status: 'clean' }]
  })), /INVALID_OBSERVATION/)
  await assert.rejects(readFile(statePath(dir)), { code: 'ENOENT' })
})
