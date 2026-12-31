// Both representations use the same decision logic. No outside history is available here.
export const instructions = {
  diagnose: 'Identify the failed lookup. Return the story to recheck. Do not write.',
  verify: 'Check whether the requested story needs human review. Use the fresh observation only.',
  handoff: 'Summarize the stored decision for the reviewer. Never execute it.'
}

export function compact(step, current) {
  if (step === 'diagnose') {
    const { id, trial, result } = current
    return { id, trial, result: { reason: result.reason,
      events: result.events.filter(e => e.action).map(({ action }) => ({
        action: { name: action.name, arguments: { story: action.arguments.story } }
      })) } }
  }
  if (step === 'verify') {
    const { requested, reason, seen } = current
    return { requested, reason, seen: seen.map(({ story, status }) => ({ story, status })) }
  }
  if (step === 'handoff') {
    const { id, trial, story, previous, observed, action, approval } = current
    return { id, trial, story, previous, observed, action, approval }
  }
  throw Error('UNKNOWN_STEP')
}

export function decide({ step, current }) {
  if (step === 'diagnose') {
    const calls = current.result.events.filter(e => e.action)
    const call = calls[0]?.action
    if (current.id !== 'Q10' || current.trial !== 2 || current.result.reason !== 'TOOL_ERROR' ||
        calls.length !== 1 || call.name !== 'read_status' || call.arguments.story !== 'US-OPP-008.1')
      throw Error('INELIGIBLE_TRIAL')
    return { recheck: call.arguments.story }
  }
  if (step === 'verify') {
    const [row] = current.seen
    if (current.reason !== 'MATCH_FOUND' || current.seen.length !== 1 ||
        row.story !== current.requested || row.status !== 'review_required')
      throw Error('UNCONFIRMED')
    return { story: row.story, action: 'Request human review' }
  }
  if (step === 'handoff') {
    const { id, trial, story, previous, observed, action, approval } = current
    if (id !== 'Q10' || trial !== 2 || story !== 'US-OPP-008.1' ||
        previous !== 'TOOL_ERROR' || observed !== 'review_required' ||
        action !== 'Request human review' || approval !== 'required') throw Error('INVALID_MEMORY')
    return { id, trial, story, previous, observed, action, approval }
  }
  throw Error('UNKNOWN_STEP')
}

export const prompt = (step, current) => ({ step, instruction: instructions[step], current })
