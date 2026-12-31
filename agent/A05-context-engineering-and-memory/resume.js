import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { compact, decide, prompt } from './context.js'

// A fresh process reads one file. No MCP imports, previous turns or execution tools.
const memory = JSON.parse(readFileSync(process.argv[2] ?? new URL('./evidence/decision.json', import.meta.url)))
const { planId, approval, ...body } = memory
const proposal = { tool: 'create_followup', output: 'Q10-trial-2.followup.json', body }
if (approval !== 'required' || createHash('sha256').update(JSON.stringify(proposal)).digest('hex') !== planId)
  throw Error('INVALID_MEMORY')
const context = prompt('handoff', compact('handoff', memory))
console.log(JSON.stringify({ context, decision: decide(context) }, null, 2))
