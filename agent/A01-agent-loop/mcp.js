import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { fileURLToPath } from 'node:url'
import { run } from './agent.js'

export async function runPortal(task, limits) {
  const client = new Client({ name: 'assessment-agent', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../../tool&mcp/T03-mcp-permissions/server.js', import.meta.url))],
    stderr: 'ignore'
  })
  let ready = false
  try {
    return await run(task, limits, async (action, signal) => {
      if (!ready) {
        await client.connect(transport, { signal })
        signal.throwIfAborted()
        const { tools } = await client.listTools({}, { signal })
        if (!tools.some(tool => tool.name === action.name)) throw new Error('Missing tool')
        ready = true
      }
      signal.throwIfAborted()
      return client.callTool(action, undefined, { signal })
    })
  } finally {
    await client.close()
  }
}
