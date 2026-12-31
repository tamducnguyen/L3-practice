const { Worker } = require('node:worker_threads')
const { simple, select } = require('./router.cjs')
const CAP = 2
const TIMEOUT_MS = 10000
let busy = false

// The host selects evidence. Callers cannot supply file names or executable code.
function evidence(role) {
  if (role === 'permissions') {
    const log = require('../A06-guardrails-hooks-permissions-and-human-in-the-loop/blocked-actions.json')
    return log.events.map(({ result: r, files }) => ({
      outcome: r.outcome, reason: r.reason, writerCalled: r.writerCalled,
      prompted: r.prompted, files: files.length
    }))
  }
  const { traces } = require('../A08-observability-and-failure-modes/capture.json')
  const tasks = require('../A03-agent-evaluation/tasks.json').map(({ id, limits }) => ({ id, limits }))
  const expected = new Set(tasks.flatMap(t => [1, 2, 3].map(i => t.id + '/' + i)))
  for (const t of traces) if (!expected.delete(t.id + '/' + t.trial)) throw Error('Invalid trial')
  if (expected.size) throw Error('Incomplete evidence')
  if (role === 'recovery') return { traces: traces.map(({ traceId, id, trial, spans }) =>
    ({ traceId, id, trial, spans: id === 'Q10' && trial === 2 ? spans : spans.map(() => ({})) })) }
  if (role !== 'budgets') throw Error('Unknown role')
  return { tasks, capture: { traces: traces.map(({ id, trial, elapsedMs, spans }) => ({
    id, trial, elapsedMs, spans: spans.map(({ endMs, result }) =>
      ({ endMs, result: { turns: result.turns, tokens: result.tokens } }))
  })) } }
}

function request(worker, role, input) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(fail, TIMEOUT_MS)
    function finish() {
      clearTimeout(timer)
      worker.off('message', receive)
      worker.off('exit', fail)
      worker.off('error', fail)
    }
    function fail() {
      finish()
      reject(Error('Worker unavailable'))
    }
    function receive(reply) {
      finish()
      const result = reply?.result
      if (reply?.role !== role || reply.threadId !== worker.threadId ||
          typeof result?.passed !== 'boolean' || !Array.isArray(result.violations) ||
          result.passed !== (result.violations.length === 0)) return reject(Error('Invalid reply'))
      resolve(reply)
    }
    worker.once('exit', fail)
    worker.once('error', fail)
    worker.once('message', receive)
    try { worker.postMessage({ role, input }) } catch { fail() }
  })
}

async function orchestrate(signals, load = evidence) {
  if (busy) throw Error('COORDINATOR_BUSY')
  const route = simple(signals)
  if (route.mode === 'REJECT') return { mode: 'REJECT', assigned: [], decision: 'REJECT', events: [], peak: 0 }
  const assigned = route.mode === 'DIRECT' ? route.assigned : select(signals)
  const mode = assigned.length === 1 ? 'DIRECT' : 'ORCHESTRATED'
  const queue = [...assigned]
  const results = {}
  const events = []
  let active = 0, peak = 0
  busy = true
  async function lane() {
    const worker = new Worker(require.resolve('./worker.cjs'))
    const threadId = worker.threadId
    try {
      while (queue.length) {
        const role = queue.shift()
        active++
        peak = Math.max(peak, active)
        events.push({ event: 'dispatch', threadId, role, active, pending: [...queue] })
        try {
          const { result, started, finished } = await request(worker, role, load(role))
          results[role] = result
          events.push({ event: 'return', threadId, role, started, finished, passed: result.passed })
        } catch {
          events.push({ event: 'error', threadId, role, reason: 'JOB_FAILED' })
          return
        } finally {
          active--
        }
      }
    } finally {
      await worker.terminate()
    }
  }
  try {
    const lanes = await Promise.allSettled(Array.from({ length: Math.min(CAP, assigned.length) }, lane))
    const ok = lanes.every(l => l.status === 'fulfilled') && assigned.every(r => results[r]?.passed === true)
    return { mode, assigned, cap: CAP, peak, events, results, decision: ok ? 'PASS' : 'HOLD' }
  } finally { busy = false }
}
module.exports = { orchestrate, evidence }
