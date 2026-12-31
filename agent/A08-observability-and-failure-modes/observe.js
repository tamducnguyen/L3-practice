import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { tasks, k } from '../A03-agent-evaluation/score.js'
import { observe } from './monitor.js'
import { summarize } from './summary.js'

const runId = randomUUID()
const capture = { runId, startedAt: new Date().toISOString(), traces: [] }
for (const item of tasks) {
  for (let trial = 1; trial <= k; trial++)
    capture.traces.push(await observe(item, trial, runId))
}
const summary = summarize(capture)
if (process.argv.includes('--record')) {
  for (const [name, data] of Object.entries({ capture, summary }))
    await writeFile(new URL(name + '.json', import.meta.url), JSON.stringify(data, null, 2) + '\n')
}
console.log(JSON.stringify(summary, null, 2))
