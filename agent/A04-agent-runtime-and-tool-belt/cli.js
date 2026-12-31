import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { run } from './runtime.js'

async function confirm(payload) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return await ui.question(payload + 'Type CREATE to save this local follow-up once: ') === 'CREATE'
  } finally {
    ui.close()
  }
}

try {
  const result = await run(process.argv.slice(2), {
    directory: fileURLToPath(new URL('.', import.meta.url)), confirm
  })
  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  console.error(/^[A-Z_]+$/.test(error.message) ? error.message : 'RUNTIME_ERROR')
  process.exitCode = 1
}
