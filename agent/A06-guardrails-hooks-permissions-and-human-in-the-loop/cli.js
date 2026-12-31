import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { createHost, filename } from './guard.js'

async function ask({ payload, phrase, timeoutMs }) {
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return await ui.question('Publish once to the local simulator (' + filename + ')?\n' +
      payload + 'Type ' + phrase + ' within 60 seconds to confirm: ',
      { signal: AbortSignal.timeout(timeoutMs) })
  } finally {
    ui.close()
  }
}

const dispatch = createHost({
  directory: fileURLToPath(new URL('.', import.meta.url)),
  ask: process.stdin.isTTY && process.stdout.isTTY ? ask : undefined
})
const args = process.argv.slice(2)
let proposal = { name: 'preview_handoff', arguments: { story: 'US-OPP-008.1' } }
if (args.length === 1 && ['publish_handoff', 'delete_report'].includes(args[0])) {
  proposal.name = args[0]
} else if (args.length) {
  try {
    proposal = args.length === 1 ? JSON.parse(args[0]) : null
  } catch {
    proposal = null
  }
}
const result = await dispatch(proposal)
console.log(JSON.stringify(result, null, 2))
if (['BLOCKED', 'ERROR'].includes(result.outcome)) process.exitCode = 1
