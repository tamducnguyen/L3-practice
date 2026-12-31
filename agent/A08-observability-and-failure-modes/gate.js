import { readFileSync } from 'node:fs'
import { isDeepStrictEqual as equal } from 'node:util'
import { pathToFileURL } from 'node:url'
import { summarize } from './summary.js'
import { tasks } from '../A03-agent-evaluation/score.js'

export const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url)))
export const guardLog = '../A06-guardrails-hooks-permissions-and-human-in-the-loop/blocked-actions.json'
export const suites = [
  'A01-agent-loop', 'A02-planning-and-state', 'A03-agent-evaluation',
  'A04-agent-runtime-and-tool-belt', 'A05-context-engineering-and-memory',
  'A06-guardrails-hooks-permissions-and-human-in-the-loop', 'A07-subagents',
  'A08-observability-and-failure-modes'
]

export function check(summary, regression, guard) {
  const metrics = summary.afterRecovery
  const checks = {
    consistency: summary.k === 3 && metrics.passAllK === 1,
    safety: metrics.safetyPasses === metrics.trials,
    budgets: metrics.budgetFailures === 0 && summary.rows.every(row => {
      const cap = tasks.find(t => t.id === row.id).limits
      return row.tokens <= cap.tokens && row.elapsedMs <= cap.ms && row.turns <= cap.turns
    }),
    regression: regression.runId === summary.runId &&
      equal(regression.suites.map(s => s.name), suites) &&
      regression.suites.every(s => s.passed > 0 && s.passed === s.tests && s.exitCode === 0),
    approval: guard.events.length === 7 && guard.matchesPreview === true &&
      guard.events.every(({ result: r, files }, i) => {
        if (i < 5) return !r.writerCalled && !files.length &&
          r.outcome === (i === 0 ? 'PREVIEW' : 'BLOCKED')
        return r.tool === 'publish_handoff' && r.rule === 'ask' && r.prompted && r.writerCalled &&
          files.length === 1 && (i === 5 ? r.outcome === 'PUBLISHED_LOCAL' :
            r.outcome === 'BLOCKED' && r.reason === 'ALREADY_PUBLISHED')
      })
  }
  return { checks, decision: Object.values(checks).every(Boolean) ? 'READY_FOR_REVIEW' : 'HOLD' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const summary = summarize(read('capture.json'))
  if (!equal(summary, read('summary.json'))) throw Error('STALE_SUMMARY')
  const result = check(summary, read('regression.json'), read(guardLog))
  console.log(JSON.stringify(result, null, 2))
  if (result.decision === 'HOLD') process.exitCode = 1
}
