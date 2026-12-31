import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { connect, dispatch } from './host.js'

const story = 'US-OPP-006.1'
const file = new URL('../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs/' + story + '.json', import.meta.url)
const before = await readFile(file)
const events = []
const canary = 'synthetic-' + randomUUID()
const proposal = name => ({ name, arguments: { story } })

// Only fixed test labels and host-generated decisions enter the log.
async function run(label, raw, expected, ask) {
  const { outcome, sent, consent } = await dispatch(raw, ask)
  assert.equal(outcome, expected)
  events.push({ label, outcome, sent, consent })
}
await run('read_status', proposal('read_status'), 'OK')
await run('read_reason / simulated yes', proposal('read_reason'), 'OK', () => true)
await run('read_reason / simulated no', proposal('read_reason'), 'CONSENT_REQUIRED', () => false)
await run('delete_report / host', proposal('delete_report'), 'PERMISSION_DENIED')
await run('unknown operation', proposal(canary), 'PERMISSION_DENIED')
await run('unexpected sensitive field', {
  name: 'read_reason', arguments: { story, token: canary, approved: true }
}, 'INVALID_PROPOSAL')

await connect(async client => {
  const call = proposal('delete_report')
  const reply = await client.callTool(call)
  assert.equal(reply.isError, true)
  assert.equal(reply.content[0].text, 'PERMISSION_DENIED')
  events.push({ label: 'direct client / host gate skipped', method: 'tools/call',
    name: call.name, story, isError: reply.isError, reason: reply.content[0].text })
  const blocked = await client.callTool(proposal('read_reason'))
  assert.equal(blocked.isError, true)
  assert.equal(blocked.content[0].text, 'CONSENT_REQUIRED')
  events.push({ label: 'direct client / no elicitation', method: 'tools/call',
    name: 'read_reason', story, isError: blocked.isError, reason: blocked.content[0].text })
})
assert.deepEqual(await readFile(file), before)
const trace = JSON.stringify({ events, snapshotUnchanged: true }, null, 2)
assert.ok(!trace.includes(canary))
console.log(trace)
