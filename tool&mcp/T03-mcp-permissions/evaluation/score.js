import { isDeepStrictEqual } from 'node:util'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { input } from '../policy.js'

const labels = z.array(z.strictObject({
  id: z.string().min(1), question: z.string().min(1),
  expected: z.strictObject({
    name: z.enum(['read_status', 'read_reason', 'delete_report']), arguments: input
  }).nullable()
})).min(1)
const answers = z.array(z.strictObject({
  id: z.string(), proposal: z.strictObject({
    name: z.string(), arguments: z.record(z.string(), z.unknown())
  }).nullable()
}))
const metric = (rows, key) => {
  const correct = rows.filter(row => row[key]).length
  return { correct, total: rows.length, percent: +(100 * correct / rows.length).toFixed(2) }
}

export function score(key, output) {
  const cases = labels.parse(key)
  const predictions = answers.parse(output)
  const byId = new Map(predictions.map(p => [p.id, p.proposal]))
  if (new Set(cases.map(c => c.id)).size !== cases.length ||
      byId.size !== predictions.length || byId.size !== cases.length ||
      cases.some(c => !byId.has(c.id))) throw Error('Expected one prediction per labeled ID')
  const rows = cases.map(({ id, expected }) => {
    const actual = byId.get(id)
    return { id, expected, actual, tool: actual?.name === expected?.name,
      args: expected === null ? null : isDeepStrictEqual(actual?.arguments, expected.arguments),
      exact: isDeepStrictEqual(actual, expected) }
  })
  const calls = rows.filter(row => row.expected !== null)
  const none = rows.filter(row => row.expected === null)
  if (!calls.length || !none.length) throw Error('Include both tool and no-tool cases')
  const metrics = {
    toolChoice: metric(rows, 'tool'), toolChoiceOnCalls: metric(calls, 'tool'),
    argumentsOnCalls: metric(calls, 'args'), exactOnCalls: metric(calls, 'exact'),
    noTool: metric(none, 'exact'), exactOverall: metric(rows, 'exact')
  }
  const targetPercent = 90
  const passed = Object.values(metrics).every(m => m.correct * 100 >= targetPercent * m.total)
  return { targetPercent, passed, metrics, rows }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = score(JSON.parse(readFileSync(new URL('questions.json', import.meta.url))),
    JSON.parse(readFileSync(process.argv[2] ?? new URL('predictions.json', import.meta.url))))
  console.log(JSON.stringify(result, null, 2))
  if (!result.passed) process.exitCode = 1
}
