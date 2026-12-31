import { readFileSync } from 'node:fs'
import { z } from 'zod'

const rules = z.strictObject({
  read_status: z.enum(['allow', 'deny']),
  read_reason: z.enum(['ask', 'deny']),
  delete_report: z.literal('deny')
})
const story = z.string().regex(/^US-OPP-[0-9]{3}\.[0-9]$/)
const policy = z.strictObject({
  default: z.literal('deny'),
  stories: z.array(story).min(1),
  host: rules,
  server: rules
}).parse(JSON.parse(readFileSync(new URL('./permissions.json', import.meta.url), 'utf8')))

export const input = z.strictObject({ story: z.enum(policy.stories) })
export function decision(layer, name) {
  return Object.hasOwn(policy[layer], name) ? policy[layer][name] : policy.default
}
export const question = id => 'Share the saved review reason for ' + id + ' once?'
