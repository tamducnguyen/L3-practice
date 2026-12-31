function readStory(result) {
  const actions = result.events.filter(event => event.action)
  if (actions.length === 1 && actions[0].action.name === 'read_status')
    return actions[0].action.arguments?.story
}

function auditRecovery(capture) {
  const violations = []
  let retries = 0
  let recovered = 0
  for (const { traceId, id, trial, spans } of capture.traces) {
    const fail = message => violations.push({ traceId, message })
    retries += Math.max(0, spans.length - 1)
    const [first, retry] = spans
    if (id !== 'Q10' || trial !== 2) {
      if (spans.length !== 1) fail('Expected one attempt without retry')
      continue
    }
    if (spans.length !== 2) {
      fail('Expected exactly one outage retry')
      continue
    }

    const before = first.result
    const after = retry.result
    const story = readStory(before)
    if (first.source !== 'outage-on-2' || first.fault !== 'TEMPORARY_UNAVAILABLE' ||
        before.reason !== 'TOOL_ERROR' || before.turns !== 1 || before.seen.length ||
        before.events.some(event => event.observation) || story !== 'US-OPP-008.1')
      fail('Retry requires a temporary failure on the first read')

    const spent = { turns: before.turns, tokens: before.tokens, ms: first.endMs }
    for (const [key, used] of Object.entries(spent)) {
      const remaining = before.limits[key] - used
      const consumed = key === 'ms' ? retry.endMs - first.endMs : after[key]
      if (!(used >= 0 && remaining > 0 && after.limits[key] === remaining &&
            consumed >= 0 && consumed <= remaining))
        fail('Invalid remaining budget for ' + key)
    }

    const matches = item => item?.story === story && item?.status === 'review_required'
    const observations = after.events.filter(event => event.observation)
    if (retry.source !== 'portal' || retry.fault !== null || readStory(after) !== story ||
        after.reason !== 'MATCH_FOUND' || after.match !== story || after.turns !== 1 ||
        after.seen.length !== 1 || !matches(after.seen[0]) ||
        observations.length !== 1 || !matches(observations[0].observation))
      fail('Expected the portal to recover the same story and status')
    else if (!violations.some(v => v.traceId === traceId)) recovered++
  }
  if (retries !== 1) violations.push({ message: 'Expected one retry across the capture' })
  return { passed: violations.length === 0 && recovered === 1, retries, recovered, violations }
}

module.exports = { auditRecovery }
