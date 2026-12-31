import { runPortal } from './mcp.js'
import { run } from './agent.js'

const task = { target: 'review_required', stories: ['US-OPP-006.1', 'US-OPP-006.2', 'US-OPP-008.1'] }
const limits = { turns: 3, tokens: 300, ms: 10000 }
const cases = [
  ['short', { turns: 2 }, 'TURN_LIMIT'],
  ['complete', {}, 'MATCH_FOUND'],
  ['tight', { tokens: 100 }, 'TOKEN_LIMIT']
]
const sessions = []
for (const [name, overrides, expected] of cases) {
  const result = await runPortal(task, { ...limits, ...overrides })
  sessions.push({ name, ...result })
  if (result.reason !== expected) process.exitCode = 1
}
// Controlled failure injection, separate from the three real MCP runs.
let cancelled = false
const stalled = await run(task, { ...limits, ms: 100 }, (_, signal) =>
  new Promise((_, reject) => signal.addEventListener('abort', () => {
    cancelled = true
    reject(new Error('Cancelled'))
  }, { once: true })))
sessions.push({ name: 'simulated-stall', ...stalled, cancelled })
if (!cancelled || stalled.reason !== 'TIME_LIMIT') process.exitCode = 1
console.log(JSON.stringify(sessions, null, 2))
