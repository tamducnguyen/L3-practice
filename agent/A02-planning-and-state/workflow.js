import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { input } from '../../tool&mcp/T03-mcp-permissions/policy.js'
import { runPortal } from '../A01-agent-loop/mcp.js'

export const plan = JSON.parse(await readFile(new URL('./plan.json', import.meta.url), 'utf8'))
const { steps, target, stepLimits } = plan
if (plan.version !== 1 || target !== 'review_required' || !steps.length ||
    new Set(steps.map(s => s.story)).size !== steps.length ||
    steps.some((s, i) => s.id !== 'S' + (i + 1) || !input.safeParse({ story: s.story }).success))
  throw Error('INVALID_PLAN')

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const planHash = digest(plan)
const statuses = ['clean', 'corrected_preview', 'review_required']

function snapshot(done) {
  const body = {
    version: 1, planHash, goal: plan.goal, done,
    next: steps[done.length]?.id ?? null,
    reviewQueue: done.filter(row => row.status === target).map(row => row.story)
  }
  return { ...body, checksum: digest(body) }
}

async function restore(path) {
  let raw
  try {
    raw = await readFile(path, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return snapshot([])
    throw Error('STATE_READ_FAILED')
  }
  let saved
  try { saved = JSON.parse(raw) } catch { throw Error('INVALID_STATE') }
  if (saved?.planHash !== planHash) throw Error('PLAN_MISMATCH')
  const rows = saved.done
  if (!Array.isArray(rows) || rows.length > steps.length ||
      rows.some((row, i) => !statuses.includes(row?.status) ||
        !isDeepStrictEqual(row, { ...steps[i], status: row.status })) ||
      !isDeepStrictEqual(saved, snapshot(rows))) throw Error('INVALID_STATE')
  return saved
}

async function commit(path, state) {
  const temp = path + '.' + randomUUID() + '.tmp'
  await writeFile(temp, JSON.stringify(state, null, 2) + '\n', { flag: 'wx', flush: true })
  await rename(temp, path)
}

export async function execute(directory, emit, run = runPortal) {
  await mkdir(directory, { recursive: true })
  const path = join(directory, 'state.json')
  let state = await restore(path)
  await emit({ event: 'loaded', completed: state.done.map(s => s.id), next: state.next })
  for (const step of steps.slice(state.done.length)) {
    const result = await run({ target, stories: [step.story] }, stepLimits)
    const action = result.events.find(event => event.action)?.action
    await emit({ event: 'attempt', step: step.id, action, stop: result.reason,
      turns: result.turns, tokens: result.tokens })
    if (!['MATCH_FOUND', 'NO_MATCH'].includes(result.reason)) throw Error(result.reason)
    const row = result.seen[0]
    if (result.seen.length !== 1 || row.story !== step.story || !statuses.includes(row.status) ||
        (result.reason === 'MATCH_FOUND') !== (row.status === target))
      throw Error('INVALID_OBSERVATION')
    state = snapshot([...state.done, { id: step.id, story: row.story, status: row.status }])
    await commit(path, state)
    await emit({ event: 'checkpoint', step: step.id, status: row.status, next: state.next,
      checksum: state.checksum })
  }
  await emit({ event: 'complete', reviewQueue: state.reviewQueue })
  return state
}
