import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { workflow } from './workflow.js'

const tickets = JSON.parse(readFileSync(new URL('./tickets.json', import.meta.url)))
const folder = new URL('./live-results/', import.meta.url)
mkdirSync(folder, { recursive: true })
for (const ticket of tickets) {
  if (!/^QA-[0-9]{2}$/.test(ticket.id)) throw Error('Invalid fixture ID')
  const result = await workflow(ticket, (stage, request) => {
    const cwd = mkdtempSync(join(tmpdir(), 'w01-'))
    const output = join(cwd, 'reply.json')
    console.log(ticket.id, stage)
    execFileSync('codex', ['exec', '--ephemeral', '--ignore-user-config', '--skip-git-repo-check',
      '--sandbox', 'read-only', '-o', output, '-'], {
      input: request, cwd, timeout: 120000, stdio: ['pipe', 'ignore', 'pipe']
    })
    return readFileSync(output, 'utf8').trim()
  })
  writeFileSync(new URL(ticket.id + '.json', folder), JSON.stringify(result, null, 2) + '\n')
  console.log(result.state, result.reason)
  if (result.state === 'STOPPED') process.exitCode = 1
}
