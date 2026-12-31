import { connect } from '../../tool&mcp/T03-mcp-permissions/host.js'
import { defaults, review } from './retry.js'

const requests = ['US-OPP-008.1', 'US-OPP-006.2'].map(story => ({ name: 'read_status', arguments: { story } }))
const cases = [
  ['lost-two-replies', {}, 2],
  ['persistent-reset', {}, 3],
  ['call-budget', { calls: 2 }, 2],
  ['token-budget', { tokens: 60 }, 0],
  ['permission-denied', {}, 0],
  ['time-budget', { ms: 80 }, 0],
  ['write-request', {}, 0]
]

const log = await connect(async client => {
  const rows = []
  for (const [scenario, overrides, losses] of cases) {
    const limits = { ...defaults, ...overrides }
    let reads = 0, dropped = 0
    const queue = scenario === 'write-request' ? [{ name: 'delete_report', arguments: requests[0].arguments }] : requests
    const result = await review(queue, async (action, signal) => {
      if (scenario === 'time-budget') return new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(Error('cancelled')), { once: true }))
      if (scenario === 'permission-denied' && action.arguments.story === 'US-OPP-006.2')
        return { isError: true, content: [{ type: 'text', text: 'PERMISSION_DENIED' }] }
      reads++
      const reply = await client.callTool(action, undefined, { signal })
      // Simulate a transport losing a response after the real read has already completed.
      if (!reply.isError && action.arguments.story === 'US-OPP-006.2' && dropped < losses) {
        dropped++
        throw Object.assign(Error('simulated lost response'), { code: 'ECONNRESET' })
      }
      return reply
    }, limits)
    rows.push({ scenario, limits, mcpReads: reads, simulatedLostReplies: dropped, result })
  }
  return rows
})
console.log(JSON.stringify(log, null, 2))
