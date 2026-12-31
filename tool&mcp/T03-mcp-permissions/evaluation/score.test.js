import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { score } from './score.js'

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const cases = read('questions.json')
const control = cases.map(({ id, expected }) => ({ id, proposal: expected }))

test('fixed holdout covers four balanced classes and excludes labels from model input', () => {
  const prompt = execFileSync(process.execPath, ['evaluation/prompt.js'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8'
  })
  assert.deepEqual(JSON.parse(prompt.match(/<questions>(.*)<\/questions>/)[1]),
    cases.map(({ id, question }) => ({ id, question })))
  assert.doesNotMatch(prompt, /"expected"/)
  const normalize = text => text.trim().replaceAll('\r', '')
  assert.equal(normalize(prompt), normalize(readFileSync(new URL('input.txt', import.meta.url), 'utf8')))
  for (const name of ['read_status', 'read_reason', 'delete_report', undefined])
    assert.equal(cases.filter(c => c.expected?.name === name).length, 6)
})

test('saved results reproduce from the model predictions and labels', () => {
  const result = score(cases, read('predictions.json'))
  assert.deepEqual(result, read('results.json'))
  assert.equal(result.passed, true)
})

test('wrong ID, wrong tool and spurious call have distinct penalties', () => {
  const predictions = structuredClone(control)
  predictions[0].proposal.arguments.story = 'US-OPP-008.1'
  predictions[1].proposal.name = 'read_status'
  predictions[2].proposal = control[0].proposal
  const { metrics, passed } = score(cases, predictions.reverse())
  assert.equal(metrics.toolChoice.correct, 22)
  assert.equal(metrics.argumentsOnCalls.correct, 17)
  assert.equal(metrics.exactOnCalls.correct, 16)
  assert.equal(metrics.exactOverall.correct, 21)
  assert.equal(metrics.noTool.correct, 5)
  assert.equal(passed, false)
})

test('missing, duplicate and unknown IDs cannot inflate the score', () => {
  for (const last of [[], [control[0]], [{ id: 'unknown', proposal: null }]])
    assert.throws(() => score(cases, [...control.slice(0, -1), ...last]), /one prediction/)
})
