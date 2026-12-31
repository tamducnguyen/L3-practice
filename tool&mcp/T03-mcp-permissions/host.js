import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { ElicitRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { fileURLToPath } from 'node:url'
import Ajv from 'ajv'
import { z } from 'zod'
import { input, decision, question } from './policy.js'

const proposal = z.strictObject({ name: z.string(), arguments: input })

// A separate connection per proposal keeps the consent callback scoped to one call.
export async function connect(work, confirm) {
  const client = new Client({ name: 'qa-reader', version: '1.0.0' },
    { capabilities: confirm ? { elicitation: { form: {} } } : {} })
  if (confirm) client.setRequestHandler(ElicitRequestSchema, confirm)
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.js', import.meta.url))],
    stderr: 'ignore'
  })
  try {
    await client.connect(transport)
    return await work(client)
  } finally {
    await client.close()
  }
}

export async function dispatch(raw, ask) {
  const parsed = proposal.safeParse(raw)
  if (!parsed.success) return { outcome: 'INVALID_PROPOSAL', sent: false }
  const call = parsed.data
  const rule = decision('host', call.name)
  if (rule === 'deny') return { outcome: 'PERMISSION_DENIED', sent: false }
  let consent = 'none'
  async function confirm({ params }) {
    const expected = question(call.arguments.story)
    if (rule !== 'ask' || consent !== 'none' || params.mode !== 'form' ||
        params.message !== expected) return { action: 'decline' }
    consent = 'declined'
    try {
      if (await ask?.(expected) === true) {
        consent = 'approved'
        return { action: 'accept', content: { approve: true } }
      }
    } catch {
      // Missing or failed user input cannot grant consent.
    }
    return { action: 'decline' }
  }
  return connect(async client => {
    const { tools } = await client.listTools()
    const tool = tools.find(t => t.name === call.name)
    if (!tool || !new Ajv().validate(tool.inputSchema, call.arguments))
      return { outcome: 'INVALID_TOOL', sent: false }
    const reply = await client.callTool(call)
    const outcome = rule === 'ask' && consent !== 'approved' ? 'CONSENT_REQUIRED'
      : reply.isError ? 'SERVER_ERROR' : 'OK'
    return { outcome, sent: true, consent, ...(outcome === 'OK' && { data: reply.structuredContent }) }
  }, confirm)
}
