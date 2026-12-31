import Ajv from 'ajv'
import { withClient } from './client.js'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

export async function run(query = '006') {
  const trace = []
  const started = new Date().toISOString()
  const session = await withClient(async (client, serverPid) => {
    const { tools } = await client.listTools()
    const { resources } = await client.listResources()
    const { prompts } = await client.listPrompts()
    const search = tools.find(t => t.name === 'search_reports')
    const guide = resources.find(r => r.uri === 'portal://reports/status-guide')
    const handoff = prompts.find(p => p.name === 'review-handoff')
    if (!search || !guide || !handoff) throw new Error('Missing required MCP capability')

    // The host permits one known read-only tool and validates its discovered contract.
    const args = { query }
    const validate = new Ajv().compile(search.inputSchema)
    if (!validate(args)) throw new Error('Enter an ID fragment such as 006.')
    const result = await client.callTool({ name: search.name, arguments: args })
    if (result.isError) throw new Error(result.content[0].text)
    const matches = result.structuredContent.matches
    const resource = await client.readResource({ uri: guide.uri })
    const definitions = JSON.parse(resource.contents[0].text)
    const prompt = matches.length ? await client.getPrompt({
      name: handoff.name, arguments: { story: matches[0].story }
    }) : null
    return { serverPid, matches, definitions, prompt }
  }, trace)
  return { started, hostPid: process.pid, ...session, trace }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const session = await run(process.argv[2])
  console.log(JSON.stringify(session, null, 2))
}
