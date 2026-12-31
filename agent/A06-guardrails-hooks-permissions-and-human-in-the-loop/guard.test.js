import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHost, filename } from './guard.js'

const cwd = new URL('.', import.meta.url)
const fresh = () => mkdtemp(join(tmpdir(), 'guard-test-'))
const proposal = { name: 'publish_handoff', arguments: { story: 'US-OPP-008.1' } }
const resolve = () => ({ story: 'US-OPP-008.1', status: 'review_required' })
const approve = ({ phrase }) => phrase

test('deny and strict argument checks precede reads and approval', async () => {
  let calls = 0
  const dispatch = createHost({ resolve: () => ++calls, ask: () => ++calls })
  for (const raw of [null, { name: 'constructor' }, { ...proposal, name: 'delete_report' },
    { ...proposal, approved: true }, { ...proposal, arguments: { ...proposal.arguments, path: '../file' } },
    { ...proposal, arguments: { story: 'US-OPP-006.1' } }]) {
    const result = await dispatch(raw)
    assert.equal(result.outcome, 'BLOCKED')
    assert.equal(result.writerCalled, false)
    assert.equal(result.prompted, false)
  }
  assert.equal(calls, 0)
})

test('a proposal cannot replay a prior approval or use a boolean', async () => {
  const directory = await fresh()
  let previous
  const dispatch = createHost({ directory, resolve, ask: ({ phrase }) => {
    const reply = previous ?? true
    previous = phrase
    return reply
  } })
  for (let i = 0; i < 2; i++) {
    const result = await dispatch(proposal)
    assert.equal(result.reason, 'APPROVAL_DECLINED')
    assert.ok(!JSON.stringify(result).includes(previous))
  }
  assert.deepEqual(await readdir(directory), [])
})

test('expiry during review or recheck prevents writes', async () => {
  const directory = await fresh()
  for (const phase of ['review', 'recheck']) {
    let time = 0, reads = 0
    const dispatch = createHost({ directory, now: () => time,
      resolve: () => {
        if (++reads === 2 && phase === 'recheck') time = 60001
        return resolve()
      },
      ask: ({ phrase }) => {
        if (phase === 'review') time = 60000
        return phrase
      } })
    assert.equal((await dispatch(proposal)).reason, 'APPROVAL_EXPIRED')
  }
  assert.deepEqual(await readdir(directory), [])
})

test('changed content, failed read or unavailable reviewer stops publication', async () => {
  const directory = await fresh()
  let n = 0
  const fail = () => { throw Error('private') }
  for (const [options, reason] of [
    [{ resolve: () => ({ revision: ++n }), ask: approve }, 'PLAN_CHANGED'],
    [{ resolve: fail, ask: approve }, 'RECHECK_FAILED'],
    [{ resolve, ask: fail }, 'APPROVAL_UNAVAILABLE']
  ]) {
    const result = await createHost({ directory, ...options })(proposal)
    assert.equal(result.reason, reason)
    assert.equal(result.writerCalled, false)
    assert.ok(!JSON.stringify(result).includes('private'))
  }
  assert.deepEqual(await readdir(directory), [])
})

test('two approved requests can create only one file', async () => {
  const directory = await fresh()
  const dispatch = createHost({ directory, resolve, ask: approve })
  const results = await Promise.all([dispatch(proposal), dispatch(proposal)])
  assert.deepEqual(results.map(r => r.reason ?? r.outcome).sort(), ['ALREADY_PUBLISHED', 'PUBLISHED_LOCAL'])
  assert.deepEqual(JSON.parse(await readFile(join(directory, filename))), resolve())
})

test('CLI with piped approval cannot publish', () => {
  const child = spawnSync(process.execPath, ['cli.js', 'publish_handoff'], {
    cwd, input: 'PUBLISH\n', encoding: 'utf8', timeout: 25000
  })
  assert.equal(child.status, 1)
  assert.equal(JSON.parse(child.stdout).reason, 'HUMAN_REQUIRED')
})

test('live demo reproduces the saved decision log', async () => {
  const live = execFileSync(process.execPath, ['demo.js'], { cwd, timeout: 100000 })
  assert.deepEqual(JSON.parse(live), JSON.parse(await readFile(new URL('blocked-actions.json', cwd))))
})
