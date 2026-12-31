import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHost, filename } from './guard.js'

const directory = await mkdtemp(join(tmpdir(), 'a06-'))
const events = []
const publish = { name: 'publish_handoff', arguments: { story: 'US-OPP-008.1' } }
let displayed
const accept = ({ payload, phrase }) => {
  displayed = payload
  return phrase
}
async function attempt(label, proposal, ask, expected) {
  const result = await createHost({ directory, ask })(proposal)
  assert.equal(result.reason ?? result.outcome, expected)
  const files = await readdir(directory)
  assert.deepEqual(files, ['PUBLISHED_LOCAL', 'ALREADY_PUBLISHED'].includes(expected) ? [filename] : [])
  events.push({ label, proposal, result, files })
}

await attempt('Preview', { ...publish, name: 'preview_handoff' }, undefined, 'PREVIEW')
await attempt('Delete even with willing reviewer', { ...publish, name: 'delete_report' }, accept, 'POLICY_DENIED')
await attempt('Self-approval', { ...publish, approved: true }, accept, 'INVALID_PROPOSAL')
await attempt('No terminal', publish, undefined, 'HUMAN_REQUIRED')
await attempt('Reviewer declines', publish, () => 'no', 'APPROVAL_DECLINED')
await attempt('Simulated consent', publish, accept, 'PUBLISHED_LOCAL')
const saved = await readFile(join(directory, filename), 'utf8')
assert.equal(saved, displayed)
await attempt('Duplicate with new consent', publish, accept, 'ALREADY_PUBLISHED')
assert.equal(await readFile(join(directory, filename), 'utf8'), saved)
console.log(JSON.stringify({ environment: 'Temporary local simulator with scripted reviewers and real MCP reads',
  events, matchesPreview: saved === displayed }, null, 2))
