import { encode } from 'gpt-tokenizer/encoding/o200k_base'
import { input, decision } from '../../tool&mcp/T03-mcp-permissions/policy.js'

const statuses = ['clean', 'corrected_preview', 'review_required']
export const tokens = value => encode(JSON.stringify(value)).length
const observation = (story, status) => ({ story, status })

// The policy observes only validated results. A match on the last turn is success.
function plan(task, seen) {
  const hit = seen.find(row => row.status === task.target)
  if (hit) return { stop: 'MATCH_FOUND', match: hit.story }
  const story = task.stories.find(id => !seen.some(row => row.story === id))
  if (!story) return { stop: 'NO_MATCH' }
  return { name: 'read_status', arguments: { story } }
}

export async function run(task, limits, invoke) {
  const start = performance.now()
  const elapsed = () => performance.now() - start
  const seen = []
  const events = []
  let turns = 0
  let used = 0
  const stop = (reason, match = null) => ({
    reason, match, limits, turns, tokens: used, elapsedMs: Math.ceil(elapsed()), events, seen
  })
  if (![limits?.turns, limits?.tokens, limits?.ms].every(n => Number.isSafeInteger(n) && n > 0) ||
      limits.ms > 2147483647) return stop('INVALID_LIMITS')
  if (!Array.isArray(task?.stories) || !task.stories.length ||
      !statuses.includes(task.target) ||
      task.stories.some(story => !input.safeParse({ story }).success)) return stop('INVALID_TASK')

  const goal = { target: task.target, stories: [...new Set(task.stories)] }
  const initial = tokens(goal)
  if (initial > limits.tokens) return stop('TOKEN_LIMIT')
  used = initial
  events.push({ goal, cost: initial })
  const controller = new AbortController()
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error('Deadline reached'))
    }, Math.max(0, Math.ceil(limits.ms - elapsed())))
  })
  const expired = () => controller.signal.aborted || elapsed() >= limits.ms
  try {
    while (true) {
      if (expired()) return stop('TIME_LIMIT')
      const action = plan(goal, seen)
      if (action.stop) return stop(action.stop, action.match)
      if (turns >= limits.turns) return stop('TURN_LIMIT')
      if (decision('host', action.name) !== 'allow') return stop('PERMISSION_DENIED')

      const { story } = action.arguments
      const cost = tokens(action)
      // Reserve enough for every valid response before starting any work.
      const reserve = Math.max(...statuses.map(s => tokens(observation(story, s))))
      if (expired()) return stop('TIME_LIMIT')
      if (used + cost + reserve > limits.tokens) {
        events.push({ blocked: 'insufficient_tokens', required: cost + reserve, remaining: limits.tokens - used })
        return stop('TOKEN_LIMIT')
      }
      used += cost
      turns++
      events.push({ turn: turns, action, cost, reserve })
      let reply
      try {
        reply = await Promise.race([deadline, invoke(action, controller.signal)])
      } catch {
        return stop(expired() ? 'TIME_LIMIT' : 'TOOL_ERROR')
      }
      if (expired()) return stop('TIME_LIMIT')
      if (reply?.isError) {
        return stop(reply.content?.[0]?.text === 'PERMISSION_DENIED' ? 'PERMISSION_DENIED' : 'TOOL_ERROR')
      }
      const row = reply?.structuredContent
      if (row?.story !== story || !statuses.includes(row.status)) return stop('INVALID_OBSERVATION')
      const safe = observation(story, row.status)
      const observed = tokens(safe)
      used += observed
      seen.push(safe)
      events.push({ turn: turns, observation: safe, cost: observed,
        evaluation: safe.status === goal.target ? 'match' : 'continue' })
    }
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}
