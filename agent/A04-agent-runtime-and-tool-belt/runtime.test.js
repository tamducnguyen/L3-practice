import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { run, toolsFor } from './runtime.js'

const cwd = new URL('.', import.meta.url)
const fresh = () => mkdtemp(join(tmpdir(), 'a04-test-'))
const recheck = async ({ stories }, limits) => {
  assert.deepEqual(stories, ['US-OPP-008.1'])
  assert.deepEqual(limits, { turns: 1, tokens: 100, ms: 10000 })
  return { reason: 'MATCH_FOUND', match: stories[0], seen: [{ story: stories[0], status: 'review_required' }] }
}

test('default tools are read-only and plan cannot invoke a writer', async () => {
  const directory = await fresh()
  assert.deepEqual(toolsFor(), ['read_failed_trial', 'read_status'])
  assert.deepEqual(toolsFor('execute'), ['create_followup'])
  const result = await run([], { directory, recheck, confirm: () => assert.fail() })
  assert.equal(result.outcome, 'PREVIEW')
  assert.deepEqual(await readdir(directory), [])
})

test('unknown commands and injected approval or path arguments fail closed', async () => {
  for (const args of [['delete_report'], ['constructor'], ['plan', 'create_followup'],
    ['execute'], ['execute', '0'.repeat(64), '--yes'], ['execute', '../file']])
    await assert.rejects(run(args), /UNKNOWN_MODE|INVALID_ARGUMENTS|PLAN_ID_REQUIRED/)
})

test('stale IDs and failed or conflicting observations block approval', async () => {
  const confirm = () => assert.fail('unexpected approval prompt')
  const id = (await run([], { recheck })).preview.planId
  await assert.rejects(run(['execute', '0'.repeat(64)], { recheck, confirm }), /STALE_PLAN/)
  for (const reply of [{ reason: 'TIME_LIMIT' }, { reason: 'MATCH_FOUND', match: 'US-OPP-006.1' },
    { reason: 'MATCH_FOUND', match: 'US-OPP-008.1', seen: [{ story: 'US-OPP-008.1', status: 'clean' }] }])
    await assert.rejects(run(['execute', id], { confirm, recheck: () => reply }), /RECHECK_NOT_CONFIRMED/)
})

test('approval must be explicit and exclusive creation preserves unrelated existing content', async () => {
  const directory = await fresh()
  const { preview } = await run([], { recheck })
  const args = ['execute', preview.planId]
  for (const confirm of [undefined, () => false, () => 'true'])
    await assert.rejects(run(args, { directory, recheck, confirm }), /APPROVAL_REQUIRED/)
  assert.deepEqual(await readdir(directory), [])
  const path = join(directory, preview.output)
  await writeFile(path, 'original')
  await assert.rejects(run(args, { directory, recheck, confirm: () => true }), /ALREADY_EXISTS/)
  assert.equal(await readFile(path, 'utf8'), 'original')
})

test('piped text cannot approve the CLI', async () => {
  const { preview } = await run([], { recheck })
  const result = spawnSync(process.execPath, ['cli.js', 'execute', preview.planId],
    { cwd, input: 'CREATE\n', encoding: 'utf8', timeout: 20000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /APPROVAL_REQUIRED/)
})

test('live MCP demo reproduces all recorded decisions', async () => {
  const result = execFileSync(process.execPath, ['demo.js'], { cwd, timeout: 70000 })
  assert.deepEqual(JSON.parse(result), JSON.parse(await readFile(new URL('run-log.json', cwd))))
})
