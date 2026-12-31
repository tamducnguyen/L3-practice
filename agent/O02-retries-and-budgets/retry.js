import { setTimeout as sleep } from 'node:timers/promises'
import { tokens } from '../A01-agent-loop/agent.js'
import { decision, input } from '../../tool&mcp/T03-mcp-permissions/policy.js'

const statuses = ['clean', 'corrected_preview', 'review_required']
const temporary = new Set(['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'])
const maxAttempts = 3
const baseDelay = 100
export const defaults = Object.freeze({ calls: 6, tokens: 240, ms: 10000 })

function interpret(reply, story) {
  if (reply?.isError) {
    const reason = reply.content?.[0]?.text
    return { error: reason === 'PERMISSION_DENIED' ? reason : 'TOOL_REJECTED' }
  }
  const row = reply?.structuredContent
  if (row?.story !== story || !statuses.includes(row.status)) return { error: 'INVALID_RESULT' }
  return { row: { story, status: row.status } }
}

// The host supplies invoke. Requests can name only read_status and never set retry policy.
export async function review(requests, invoke, limits = defaults) {
  const start = performance.now()
  const elapsed = () => Math.ceil(performance.now() - start)
  const events = [], results = [], queue = []
  let calls = 0, used = 0
  function finish(reason) {
    return { status: reason === 'DONE' ? 'COMPLETE' : results.length ? 'PARTIAL' : 'STOPPED',
      reason, results, pending: queue.slice(results.length), calls, tokens: used, elapsedMs: elapsed(), events }
  }
  if (!limits || !Object.keys(defaults).every(key =>
    Number.isSafeInteger(limits[key]) && limits[key] > 0 && limits[key] <= defaults[key]))
    return finish('INVALID_BUDGET')
  if (!Array.isArray(requests) || !requests.length || requests.length > 12)
    return finish('INVALID_REQUEST')
  for (const request of requests) {
    if (request?.name !== 'read_status' || decision('host', request.name) !== 'allow')
      return finish('POLICY_DENIED')
    const args = input.safeParse(request.arguments)
    if (!args.success || Object.keys(request).length !== 2) return finish('INVALID_REQUEST')
    if (!queue.includes(args.data.story)) queue.push(args.data.story)
  }

  const controller = new AbortController()
  const { signal } = controller
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(Error('deadline'))
    }, Math.max(0, limits.ms - elapsed()))
  })
  const expired = () => signal.aborted || elapsed() >= limits.ms
  try {
    for (const story of queue) {
      const action = { name: 'read_status', arguments: { story } }
      const cost = tokens(action)
      const reserve = Math.max(...statuses.map(status => tokens({ story, status })))
      function blocked(delay = 0) {
        if (elapsed() + delay >= limits.ms) return 'TIME_BUDGET'
        if (calls >= limits.calls) return 'CALL_BUDGET'
        if (used + cost + reserve > limits.tokens) return 'TOKEN_BUDGET'
      }
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const limit = blocked()
        if (limit) return finish(limit)
        calls++
        used += cost
        const event = { story, attempt, call: calls, atMs: elapsed(), cost, reserve }
        events.push(event)
        let response
        try {
          const reply = await Promise.race([deadline, invoke(structuredClone(action), signal)])
          response = interpret(reply, story)
        } catch (error) {
          response = { error: temporary.has(error?.code) ? error.code : 'UNKNOWN_ERROR' }
        }
        if (expired()) {
          event.outcome = 'TIME_BUDGET'
          return finish('TIME_BUDGET')
        }
        if (response.row) {
          event.outcome = 'OK'
          event.replyCost = tokens(response.row)
          used += event.replyCost
          results.push(response.row)
          break
        }
        event.outcome = response.error
        event.retryable = temporary.has(response.error)
        if (!event.retryable) return finish(response.error)
        if (attempt === maxAttempts) return finish('RETRY_LIMIT')
        const delay = baseDelay * 2 ** (attempt - 1)
        const stop = blocked(delay)
        if (stop) return finish(stop)
        event.backoffMs = delay
        try {
          await Promise.race([deadline, sleep(delay, undefined, { signal })])
        } catch {
          return finish('TIME_BUDGET')
        }
      }
    }
    return finish('DONE')
  } finally {
    clearTimeout(timer)
    controller.abort()
  }
}
