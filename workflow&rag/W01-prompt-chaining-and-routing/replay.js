import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { workflow } from './workflow.js'

export const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
export const tickets = read('tickets.json')

export async function replay(ticket, edit = (_, raw) => raw) {
  const saved = read('evidence/' + ticket.id + '.json')
  const calls = []
  const result = await workflow(ticket, (stage, request) => {
    calls.push(stage)
    const record = saved.events.find(e => e.stage === stage)
    if (!record || request !== record.request) throw Error('Unexpected request')
    return edit(stage, record.raw)
  })
  return { calls, result }
}

export async function demonstrateStop() {
  const ticket = tickets.find(t => t.id === 'QA-02')
  const replayed = await replay(ticket, (stage, raw) => {
    if (stage !== 'extract') return raw
    const draft = JSON.parse(raw)
    draft.then = draft.then.replace('HTTP 409', 'HTTP 200')
    return JSON.stringify(draft)
  })
  return { source: 'QA-02.json', injection: 'Replace HTTP 409 with HTTP 200 in the extraction reply.',
    ...replayed, generationCalls: replayed.calls.filter(s => ['API', 'UI'].includes(s)).length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const stop = await demonstrateStop()
  console.log(JSON.stringify(stop, null, 2))
  if (stop.result.reason !== 'INVALID_EXTRACT' || stop.generationCalls) process.exitCode = 1
}
