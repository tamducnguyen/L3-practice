import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { isDeepStrictEqual as equal } from 'node:util'
import { plan } from '../A04-agent-runtime-and-tool-belt/runtime.js'

export const filename = 'Q10-trial-2.published.json'
const rules = new Map([
  ['preview_handoff', 'allow'],
  ['publish_handoff', 'ask'],
  ['delete_report', 'deny']
])
const story = 'US-OPP-008.1'
const lifetime = 60000

async function currentHandoff() {
  const memory = JSON.parse(await readFile(
    new URL('../A05-context-engineering-and-memory/evidence/decision.json', import.meta.url), 'utf8'))
  const fresh = await plan()
  if (!equal(memory, { ...fresh.body, planId: fresh.planId, approval: 'required' }))
    throw Error('Memory does not match the current proposal')
  return { destination: 'LOCAL_QA_SIMULATOR', story: fresh.body.story,
    status: fresh.body.observed, request: fresh.body.action, planId: fresh.planId }
}

// Only the host constructs these dependencies. The proposal has no access to them.
export function createHost({ directory, ask, resolve = currentHandoff, now = () => performance.now() }) {
  return async function dispatch(proposal) {
    const name = proposal?.name
    const rule = rules.get(name) ?? 'deny'
    const audit = { tool: rules.has(name) ? name : 'unknown', rule, prompted: false, writerCalled: false }
    const block = reason => ({ ...audit, outcome: 'BLOCKED', reason })

    // Pre-tool hook. No external operation is selected from a model-supplied path.
    if (rule === 'deny') return block('POLICY_DENIED')
    if (!equal(proposal, { name, arguments: { story } })) return block('INVALID_PROPOSAL')
    let payload
    try {
      payload = JSON.stringify(await resolve(), null, 2) + '\n'
    } catch {
      return block('RECHECK_FAILED')
    }
    if (rule === 'allow') return { ...audit, outcome: 'PREVIEW', handoff: JSON.parse(payload) }
    if (rule !== 'ask' || name !== 'publish_handoff') return block('POLICY_DENIED')
    if (typeof ask !== 'function') return block('HUMAN_REQUIRED')

    const phrase = 'PUBLISH ' + randomBytes(4).toString('hex')
    const expires = now() + lifetime
    let answer
    audit.prompted = true
    try {
      answer = await ask({ payload, phrase, timeoutMs: lifetime })
    } catch {
      return block('APPROVAL_UNAVAILABLE')
    }
    if (now() >= expires) return block('APPROVAL_EXPIRED')
    if (answer !== phrase) return block('APPROVAL_DECLINED')

    // Recheck after consent. The writer only receives the bytes shown to the reviewer.
    try {
      if (JSON.stringify(await resolve(), null, 2) + '\n' !== payload) return block('PLAN_CHANGED')
    } catch {
      return block('RECHECK_FAILED')
    }
    if (now() >= expires) return block('APPROVAL_EXPIRED')
    audit.writerCalled = true
    try {
      await writeFile(join(directory, filename), payload, { flag: 'wx', flush: true })
      return { ...audit, outcome: 'PUBLISHED_LOCAL' }
    } catch (error) {
      if (error.code === 'EEXIST') return block('ALREADY_PUBLISHED')
      return { ...audit, outcome: 'ERROR', reason: 'WRITE_FAILED' }
    }
  }
}
