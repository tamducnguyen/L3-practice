import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { fileURLToPath } from 'node:url'

// Capture decoded JSON-RPC messages on both sides of the SDK transport.
export async function withClient(work, trace = []) {
  const client = new Client({ name: 'qa-desktop', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.js', import.meta.url))]
  })
  const send = transport.send.bind(transport)
  transport.send = (message, options) => {
    trace.push({ direction: 'client -> server', message: structuredClone(message) })
    return send(message, options)
  }
  transport.onmessage = message => {
    trace.push({ direction: 'server -> client', message: structuredClone(message) })
  }
  try {
    await client.connect(transport)
    return await work(client, transport.pid)
  } finally {
    await client.close()
  }
}
