import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { readFile } from 'node:fs/promises'
import { z } from 'zod'
import { input, decision, question } from './policy.js'

const server = new McpServer({ name: 'portal-reader', version: '1.0.0' })
const directory = new URL('../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs/', import.meta.url)
const failure = text => ({ isError: true, content: [{ type: 'text', text }] })

async function consent(story) {
  if (!server.server.getClientCapabilities()?.elicitation?.form) return false
  try {
    const reply = await server.server.elicitInput({
      mode: 'form', message: question(story),
      requestedSchema: {
        type: 'object', properties: { approve: { type: 'boolean', title: 'Share once' } },
        required: ['approve']
      }
    })
    return reply.action === 'accept' && reply.content?.approve === true
  } catch {
    return false
  }
}

const fields = {
  read_status: { key: 'status', schema: z.enum(['corrected_preview', 'clean', 'review_required']) },
  read_reason: { key: 'reason', schema: z.string().min(1).max(300) }
}
for (const [name, { key, schema }] of Object.entries(fields)) {
  const output = z.object({ story: z.string(), [key]: schema })
  server.registerTool(name, {
    description: name === 'read_status' ? 'Read one saved assessment status.' :
      'Request the saved review reason for one story with one-time consent.',
    inputSchema: input, outputSchema: output, annotations: { readOnlyHint: true }
  }, async ({ story }) => {
    const rule = decision('server', name)
    if (rule === 'deny') return failure('PERMISSION_DENIED')
    if (rule === 'ask' && !await consent(story)) return failure('CONSENT_REQUIRED')
    try {
      const source = await readFile(new URL(story + '.json', directory), 'utf8')
      const data = output.parse(JSON.parse(source))
      if (data.story !== story) return failure('INVALID_RECORD')
      return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data }
    } catch {
      return failure('INVALID_RECORD')
    }
  })
}

// Explicit refusal endpoint for the exercise. No deletion implementation exists.
server.registerTool('delete_report', {
  description: 'Always refused by this read-only connector. Never deletes a report.',
  inputSchema: input
}, () => failure('PERMISSION_DENIED'))

await server.connect(new StdioServerTransport())
