import { execute } from './workflow.js'
import { fileURLToPath } from 'node:url'

const directory = process.argv[2] ?? fileURLToPath(new URL('./work/', import.meta.url))
try {
  await execute(directory, async event => {
    console.log(JSON.stringify({ pid: process.pid, ...event }))
    // Only the interruption demo launches a worker with an IPC channel.
    if (process.send && event.event === 'checkpoint' && event.step === 'S2') {
      await new Promise(resolve => {
        process.once('message', resolve)
        process.send('checkpoint-written')
      })
    }
  })
} catch (error) {
  const reason = /^[A-Z_]+$/.test(error.message) ? error.message : 'WORKFLOW_ERROR'
  console.error(JSON.stringify({ pid: process.pid, event: 'stopped', reason }))
  process.exitCode = 1
}
