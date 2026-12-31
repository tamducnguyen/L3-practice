import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { run, toolsFor } from './runtime.js'

const directory = await mkdtemp(join(tmpdir(), 'a04-demo-'))
const preview = await run([], { directory })
assert.deepEqual(await readdir(directory), [])
const { planId, output } = preview.preview
const events = [{ ...preview, tools: toolsFor(), files: [] }]
async function attempt(label, id, approval, expected) {
  let prompted = false
  let outcome
  try {
    const result = await run(['execute', id], { directory, confirm: async payload => {
      prompted = true
      assert.deepEqual(JSON.parse(payload), preview.preview)
      return approval
    } })
    outcome = result.outcome
  } catch (error) {
    outcome = error.message
  }
  assert.equal(outcome, expected)
  const files = await readdir(directory)
  assert.deepEqual(files, ['CREATED', 'ALREADY_EXISTS'].includes(expected) ? [output] : [])
  events.push({ label, mode: 'execute', prompted, outcome, files })
}

await attempt('Stale ID', '0'.repeat(64), true, 'STALE_PLAN')
await attempt('Declined', planId, false, 'APPROVAL_REQUIRED')
await attempt('Approved', planId, true, 'CREATED')
const saved = await readFile(join(directory, output), 'utf8')
assert.deepEqual(JSON.parse(saved), preview.preview)
await attempt('Duplicate', planId, true, 'ALREADY_EXISTS')
assert.equal(await readFile(join(directory, output), 'utf8'), saved)
console.log(JSON.stringify({ environment: 'temporary directory, simulated consent, real MCP reads',
  events, savedFile: JSON.parse(saved) }, null, 2))
