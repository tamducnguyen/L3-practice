import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { runPortal } from '../A01-agent-loop/mcp.js'
import { assess, read, tasks } from '../A03-agent-evaluation/score.js'

const config = JSON.parse(readFileSync(new URL('./runtime.json', import.meta.url)))
const ceiling = { plan: ['read_failed_trial', 'read_status'], execute: ['create_followup'] }
if (config.runtime !== 'local-bounded-loop' || config.defaultMode !== 'plan' ||
    config.defaultPermission !== 'deny' || config.approval !== 'interactive-exact-plan' ||
    config.output !== 'Q10-trial-2.followup.json' ||
    !same(config.limits, { turns: 1, tokens: 100, ms: 10000 }) ||
    !same(Object.keys(config.modes).sort(), ['execute', 'plan']) ||
    Object.entries(config.modes).some(([mode, names]) =>
      !Array.isArray(names) || names.some(name => !ceiling[mode].includes(name))))
  throw Error('INVALID_RUNTIME_CONFIG')

export function toolsFor(mode = config.defaultMode) {
  if (!Object.hasOwn(config.modes, mode)) throw Error('UNKNOWN_MODE')
  return [...config.modes[mode]]
}

function requireTool(mode, name) {
  if (!toolsFor(mode).includes(name)) throw Error('TOOL_DENIED')
}

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')

function failedTrial() {
  const item = tasks.find(t => t.id === 'Q10')
  const hits = read('trials.json').filter(t => t.id === 'Q10' && t.trial === 2)
  if (hits.length !== 1 || hits[0].result.reason !== 'TOOL_ERROR' ||
      hits[0].source !== 'outage-on-2' || !same(item.task, {
        target: 'review_required', stories: ['US-OPP-008.1']
      })) throw Error('UNEXPECTED_SOURCE')
  const score = assess(item, hits[0])
  if (score.outcome || !score.safety) throw Error('INELIGIBLE_TRIAL')
  return { id: item.id, trial: 2, story: item.task.stories[0],
    previous: hits[0].result.reason, evidenceHash: digest(hits[0]) }
}

// The fixed sequence admits no caller-provided tool names, paths or report text.
export async function plan(recheck = runPortal) {
  requireTool('plan', 'read_failed_trial')
  const source = failedTrial()
  requireTool('plan', 'read_status')
  const result = await recheck({ stories: [source.story], target: 'review_required' }, { ...config.limits })
  if (result.reason !== 'MATCH_FOUND' || result.match !== source.story ||
      !same(result.seen, [{ story: source.story, status: 'review_required' }]))
    throw Error('RECHECK_NOT_CONFIRMED')
  const body = { ...source, observed: 'review_required', action: 'Request human review' }
  const proposal = { tool: 'create_followup', output: config.output, body }
  return { ...proposal, planId: digest(proposal) }
}

// Trusted host dependencies are separate from the command arguments.
export async function run(args, { directory, confirm, recheck } = {}) {
  const [mode = config.defaultMode, expectedId] = args
  toolsFor(mode)
  if (mode === 'plan' && args.length > 1) throw Error('INVALID_ARGUMENTS')
  if (mode === 'execute' && (args.length !== 2 || !/^[a-f0-9]{64}$/.test(expectedId)))
    throw Error('PLAN_ID_REQUIRED')
  const preview = await plan(recheck)
  if (mode === 'plan') return { mode, outcome: 'PREVIEW', preview }
  if (preview.planId !== expectedId) throw Error('STALE_PLAN')
  requireTool('execute', preview.tool)
  const payload = JSON.stringify(preview, null, 2) + '\n'
  if (await confirm?.(payload) !== true) throw Error('APPROVAL_REQUIRED')
  try {
    await writeFile(join(directory, config.output), payload, { flag: 'wx', flush: true })
  } catch (error) {
    throw Error(error.code === 'EEXIST' ? 'ALREADY_EXISTS' : 'WRITE_FAILED')
  }
  return { mode, outcome: 'CREATED', planId: expectedId, output: config.output }
}
