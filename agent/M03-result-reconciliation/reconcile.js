import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { read, check, guardLog } from '../A08-observability-and-failure-modes/gate.js'
import { summarize } from '../A08-observability-and-failure-modes/summary.js'
import { audit } from '../M01-agent-multiplexing/audit.cjs'

const { encode } = createRequire(new URL('../A01-agent-loop/package.json', import.meta.url))('gpt-tokenizer/encoding/o200k_base')
const count = text => encode(text).length
export const local = name => JSON.parse(readFileSync(new URL(name, import.meta.url)))
export const inputs = () => ({
  capture: read('capture.json'), summary: read('summary.json'), regression: read('regression.json'),
  guard: read(guardLog), reviews: local('reviews.json')
})

export function evaluate(capture, regression, guard) {
  const computed = summarize(capture)
  const gate = check(computed, regression, guard)
  const independent = audit(capture)
  const checks = { ...gate.checks, recoveryAudit: independent.recovery.passed,
    budgetAudit: independent.budgets.passed }
  return { computed, checks, decision: Object.values(checks).every(Boolean) ? 'READY_FOR_REVIEW' : 'HOLD' }
}

export function reconcile({ capture, summary, regression, guard, reviews }) {
  const { computed, checks, decision } = evaluate(capture, regression, guard)
  assert.deepEqual(summary, computed, 'Summary must match raw evidence')
  assert.equal(reviews.length, 2)
  const costs = []
  for (const [sender, pointer] of [['/root/m03_first', '/firstAttempt/joint/passAllK'],
    ['/root/m03_end', '/afterRecovery/passAllK']]) {
    const review = reviews.find(r => r.sender === sender)
    assert.ok(review && review.assignment.includes(capture.runId))
    const [section, ...path] = pointer.slice(1).split('/')
    const value = path.reduce((node, key) => node[key], computed[section])
    const extract = JSON.parse(review.assignment.split('Extract: ')[1])
    const expected = section === 'firstAttempt' ? { firstAttempt: { joint: computed.firstAttempt.joint } }
      : { afterRecovery: Object.fromEntries(['trials','passAtK','passAllK','outcomePasses','safetyPasses','budgetFailures']
        .map(key => [key, computed.afterRecovery[key]])) }
    assert.deepEqual(extract, expected)
    const { rationale, ...fields } = review.reply
    assert.ok(typeof rationale === 'string' && rationale.trim())
    assert.deepEqual(fields, { decision: value === 1 ? 'READY_FOR_REVIEW' : 'HOLD',
      passAllK: value, evidence: pointer })
    costs.push({ sender, input: count(review.assignment), output: count(JSON.stringify(review.reply)) })
  }
  const changes = computed.rows.filter(row => row.stops.length > 1)
  return { owner: 'Parent coordinator (/root)', runId: capture.runId,
    scope: 'A08 end-to-end review including one permitted recovery',
    firstAttempt: computed.firstAttempt.joint, endToEnd: computed.afterRecovery.passAllK,
    changes, checks, decision, costs,
    visibleTokens: costs.reduce((sum, row) => sum + row.input + row.output, 0) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const decision = reconcile(inputs())
  console.log(JSON.stringify(decision, null, 2))
  if (decision.decision === 'HOLD') process.exitCode = 1
}
