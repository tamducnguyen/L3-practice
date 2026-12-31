import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tokens } from '../A01-agent-loop/agent.js'
import { runPortal } from '../A01-agent-loop/mcp.js'
import { read } from '../A03-agent-evaluation/score.js'
import { plan } from '../A04-agent-runtime-and-tool-belt/runtime.js'
import { compact, decide, prompt } from './context.js'

const history = []
const pairs = []
const rows = []
function metrics(step, before, after) {
  return { step, before, after, saved: before - after,
    reductionPercent: +((before - after) * 100 / before).toFixed(2) }
}

// History belongs to the measurement harness. Only the baseline receives it.
function compare(step, raw, resumed) {
  const before = prompt(step, raw)
  if (history.length) before.history = [...history]
  const after = resumed?.context ?? prompt(step, compact(step, raw))
  const result = decide(after)
  assert.deepEqual(result, decide(before))
  if (resumed) assert.deepEqual(result, resumed.decision)
  const row = metrics(step, tokens(before), tokens(after))
  assert.ok(row.saved > 0)
  rows.push(row)
  pairs.push({ before, after, result })
  history.push(raw)
  return result
}

const failed = read('trials.json').filter(t => t.id === 'Q10' && t.trial === 2)
assert.equal(failed.length, 1)
const { recheck } = compare('diagnose', failed[0])
let verified
const preview = await plan(async (task, limits) => {
  assert.deepEqual(task.stories, [recheck])
  const fresh = await runPortal(task, limits)
  verified = compare('verify', { requested: recheck, ...fresh })
  return fresh
})
assert.equal(verified.story, preview.body.story)
assert.equal(verified.action, preview.body.action)
const memory = { ...preview.body, planId: preview.planId, approval: 'required' }

const directory = process.argv.includes('--record')
  ? fileURLToPath(new URL('./evidence/', import.meta.url))
  : await mkdtemp(join(tmpdir(), 'a05-'))
await mkdir(directory, { recursive: true })
const save = (name, data) => writeFile(join(directory, name), JSON.stringify(data, null, 2) + '\n')
await save('decision.json', memory)
const resumed = JSON.parse(execFileSync(process.execPath, [
  fileURLToPath(new URL('./resume.js', import.meta.url)), join(directory, 'decision.json')
], { encoding: 'utf8', timeout: 10000 }))
compare('handoff', memory, resumed)
const sum = key => rows.reduce((n, r) => n + r[key], 0)
const report = { encoding: 'o200k_base', rows, total: metrics('total', sum('before'), sum('after')),
  identicalDecisions: pairs.length, resumedDecision: resumed.decision }
await save('contexts.json', pairs)
await save('tokens.json', report)
console.log(JSON.stringify(report, null, 2))
