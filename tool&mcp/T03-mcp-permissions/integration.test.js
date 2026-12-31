import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dispatch, connect } from './host.js'

const story = 'US-OPP-006.1'
const call = name => ({ name, arguments: { story } })

test('allow returns only status and ID without asking', async () => {
  let prompts = 0
  const reply = await dispatch(call('read_status'), () => ++prompts)
  assert.deepEqual(reply.data, { story, status: 'corrected_preview' })
  assert.equal(prompts, 0)
})

test('ask binds consent to one request, with no approval reuse', async () => {
  const approved = await dispatch(call('read_reason'), msg => msg.includes(story))
  assert.deepEqual(approved.data, { story, reason: 'Recheck passed, candidate stable' })
  for (const ask of [undefined, () => false, () => 'yes', () => { throw Error() }]) {
    const denied = await dispatch(call('read_reason'), ask)
    assert.equal(denied.outcome, 'CONSENT_REQUIRED')
    assert.equal(denied.data, undefined)
  }
})

test('deny and invalid proposals never reach the server', async () => {
  for (const name of ['delete_report', 'unknown', 'constructor', '__proto__']) {
    assert.deepEqual(await dispatch(call(name), () => true), { outcome: 'PERMISSION_DENIED', sent: false })
  }
  for (const raw of [{ ...call('read_reason'), approved: true },
    { name: 'read_reason', arguments: { story, approved: true } },
    { name: 'read_status', arguments: { story: 'US-OPP-999.1' } }]) {
    assert.deepEqual(await dispatch(raw), { outcome: 'INVALID_PROPOSAL', sent: false })
  }
})

test('direct client cannot delete, expand scope or supply consent as tool input', async () => {
  await connect(async client => {
    const deletion = await client.callTool(call('delete_report'))
    assert.equal(deletion.isError, true)
    assert.equal(deletion.content[0].text, 'PERMISSION_DENIED')
    for (const args of [{ story, approved: true }, { story: 'US-OPP-999.1' }, { story: '../x' }]) {
      const result = await client.callTool({ name: 'read_reason', arguments: args })
      assert.equal(result.isError, true)
      assert.match(result.content[0].text, /Invalid arguments/)
    }
    assert.equal((await client.callTool(call('read_status'))).structuredContent.story, story)
  })
})

test('server blocks a negative consent reply even with action accept', async () => {
  await connect(async client => {
    const result = await client.callTool(call('read_reason'))
    assert.equal(result.isError, true)
    assert.equal(result.content[0].text, 'CONSENT_REQUIRED')
    assert.equal(result.structuredContent, undefined)
  }, () => ({ action: 'accept', content: { approve: false } }))
})

test('fresh evidence equals checked-in log and excludes synthetic credentials', () => {
  const live = execFileSync(process.execPath, ['demo.js'], { cwd: new URL('.', import.meta.url), encoding: 'utf8' })
  assert.doesNotMatch(live, /synthetic-|token|bearer|authorization/i)
  assert.deepEqual(JSON.parse(live), JSON.parse(readFileSync(new URL('./denied-call.json', import.meta.url))))
})
