import { fork, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = await mkdtemp(join(tmpdir(), 'a02-'))
const path = join(root, 'state.json')
const worker = fileURLToPath(new URL('./worker.js', import.meta.url))
const load = async () => JSON.parse(await readFile(path, 'utf8'))
const parse = text => text.trim().split(/\r?\n/).map(line => JSON.parse(line))
const restart = () => parse(execFileSync(process.execPath, [worker, root], {
  encoding: 'utf8', timeout: 45000
}))
const child = fork(worker, [root], { silent: true, timeout: 45000 })
let output = ''
child.stdout.on('data', chunk => { output += chunk })
child.stderr.pipe(process.stderr)
let interrupted = false
child.on('message', message => {
  if (message === 'checkpoint-written') interrupted = child.kill('SIGTERM')
})
const [exitCode, signal] = await once(child, 'close')
assert.ok(interrupted && (exitCode !== 0 || signal))
const before = await load()
assert.equal(before.next, 'S3')
const resumed = restart()
const after = await load()
const replay = restart()
assert.deepEqual(await load(), after)
const attempts = events => events.filter(e => e.event === 'attempt').map(e => e.step)
const first = parse(output)
assert.deepEqual(attempts(first), ['S1', 'S2'])
assert.deepEqual(attempts(resumed), ['S3'])
assert.deepEqual(attempts(replay), [])
assert.deepEqual(after.done.slice(0, 2), before.done)
assert.deepEqual(after.reviewQueue, ['US-OPP-008.1'])
assert.equal(after.next, null)
const trace = { first, interruption: { requested: 'SIGTERM', exitCode, signal }, resumed, replay }
if (process.argv.includes('--record')) {
  const dir = new URL('./evidence/', import.meta.url)
  await mkdir(dir, { recursive: true })
  for (const [file, data] of Object.entries({ 'interrupted.json': before, 'state.json': after, 'run-log.json': trace }))
    await writeFile(new URL(file, dir), JSON.stringify(data, null, 2) + '\n')
}
console.log(JSON.stringify(trace, null, 2))
