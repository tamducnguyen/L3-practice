import { prompt } from './prompts.js'
import { isDeepStrictEqual as same } from 'node:util'

const exact = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  same(Object.keys(obj).sort(), keys.split(' ').sort())
const nonempty = s => typeof s === 'string' && s.trim().length > 0
export const threshold = 0.8
const http = /\b(GET|POST|PUT|PATCH|DELETE) (\/[\w/-]+)/
const status = /\bHTTP ([1-5]\d\d)\b/

export async function workflow(ticket, model) {
  const events = []
  const finish = (state, reason, output = null) => ({ id: ticket?.id, state, reason, output, events })
  if (!exact(ticket, 'id text') || !nonempty(ticket.id) || !nonempty(ticket.text) ||
      ticket.text.length > 2000) return finish('STOPPED', 'INVALID_TICKET')

  async function step(stage, input, validate) {
    const request = prompt(stage, input)
    const event = { stage, request }
    events.push(event)
    try {
      event.raw = await model(stage, request)
    } catch {
      event.error = 'MODEL_ERROR'
      return
    }
    if (typeof event.raw !== 'string' || event.raw.length > 4096) {
      event.error = 'INVALID_RESPONSE'
      return
    }
    let answer
    try { answer = JSON.parse(event.raw) } catch {
      event.error = 'INVALID_JSON'
      return
    }
    event.valid = Boolean(validate(answer))
    if (!event.valid) {
      event.error = 'INVALID_' + stage.toUpperCase()
      return
    }
    return answer
  }
  const stop = () => finish('STOPPED', events.at(-1).error)
  const { id, text } = ticket
  const label = await step('classify', ticket, x => exact(x, 'id route confidence') &&
    x.id === id && ['UI', 'API', 'UNKNOWN'].includes(x.route) &&
    Number.isFinite(x.confidence) && x.confidence >= 0 && x.confidence <= 1)
  if (!label) return stop()
  const { route, confidence } = label
  if (route === 'UNKNOWN' || confidence < threshold) return finish('HUMAN_REVIEW', 'UNCERTAIN_ROUTE')
  const hasHttp = http.test(text) || status.test(text)
  if ((route === 'API') !== hasHttp) return finish('HUMAN_REVIEW', 'ROUTE_CONFLICT')
  const facts = await step('extract', { id, text, route }, x =>
    exact(x, 'id route given when then') && x.id === id && x.route === route &&
    [x.given, x.when, x.then].every(nonempty) &&
    same([x.given, x.when, x.then], text.split(/(?<=[.!?])\s+/)) &&
    (route !== 'API' || (http.test(x.when) && status.test(x.then))))
  if (!facts) return stop()
  const test = await step(route, facts, x => {
    if (route === 'UI') return exact(x, 'id kind title setup action expected') &&
      x.id === id && x.kind === 'manual' && nonempty(x.title) && x.title.length <= 120 &&
      x.setup === facts.given && x.action === facts.when && x.expected === facts.then
    const [, method, path] = facts.when.match(http)
    return same(x, { id, kind: 'http', method, path, status: Number(facts.then.match(status)[1]),
      setup: facts.given, expected: facts.then })
  })
  return test ? finish('COMPLETE', route, test) : stop()
}
