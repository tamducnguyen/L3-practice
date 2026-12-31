function auditBudgets({ traces }, tasks) {
  const caps = new Map(tasks.map(({ id, limits }) => [id, limits]))
  const violations = []
  const latencies = []
  let totalTokens = 0, totalTurns = 0
  if (!traces.length) violations.push({ reason: 'empty capture' })

  for (const { id, trial, spans, elapsedMs } of traces) {
    const limits = caps.get(id)
    const valid = n => Number.isSafeInteger(n) && n >= 0
    if (!limits || !spans?.length || !valid(elapsedMs) ||
        spans.some(s => !valid(s.result?.tokens) || !valid(s.result?.turns) ||
          !valid(s.endMs) || s.endMs > elapsedMs)) {
      violations.push({ id, trial, reason: 'missing limits or invalid measurements' })
      continue
    }

    // Recovery shares the original trial budget, including time between spans.
    const usage = { tokens: 0, turns: 0, ms: elapsedMs }
    for (const { result } of spans) {
      usage.tokens += result.tokens
      usage.turns += result.turns
    }
    for (const [metric, used] of Object.entries(usage)) {
      const limit = limits[metric]
      if (!valid(limit) || used > limit) violations.push({ id, trial, metric, used, limit })
    }
    totalTokens += usage.tokens
    totalTurns += usage.turns
    latencies.push(elapsedMs)
  }

  latencies.sort((a, b) => a - b)
  const p95Ms = latencies[Math.ceil(latencies.length * 0.95) - 1] ?? null
  return { passed: !violations.length, trials: traces.length, totalTokens, totalTurns, p95Ms, violations }
}

module.exports = { auditBudgets }
