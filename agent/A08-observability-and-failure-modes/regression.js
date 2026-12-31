import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { read, suites } from './gate.js'

const report = { runId: read('capture.json').runId, startedAt: new Date().toISOString(), suites: [] }
for (const name of suites) {
  const cwd = new URL('../' + name + '/', import.meta.url)
  const file = read('../' + name + '/package.json').scripts.test.split(' ').at(-1)
  if (!/^[a-z]+\.test\.js$/.test(file)) throw Error('Unexpected test filename')
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file],
    { cwd, encoding: 'utf8', timeout: 150000 })
  const count = key => Number(run.stdout?.match(new RegExp('# ' + key + ' ([0-9]+)'))?.[1] ?? 0)
  const row = { name, file, tests: count('tests'), passed: count('pass'), exitCode: run.status }
  report.suites.push(row)
  console.log(row)
  if (run.status !== 0 || !row.tests || row.tests !== row.passed) {
    console.error(run.stdout, run.stderr)
    process.exitCode = 1
  }
}
if (process.argv.includes('--record'))
  writeFileSync(new URL('./regression.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
