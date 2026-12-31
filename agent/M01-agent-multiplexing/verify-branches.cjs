const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const evidence = require('./sessions.json')
const git = (...args) => execFileSync('git', args, { cwd: __dirname, encoding: 'utf8' }).trim()
const [first, second] = evidence.sessions
assert.equal(git('merge-base', first.commit, second.commit), evidence.base)
const files = new Set()
for (const session of evidence.sessions) {
  const changed = git('diff', '--name-only', evidence.base, session.commit).split(/\r?\n/)
  assert.deepEqual(changed, session.files)
  for (const path of changed) {
    assert.ok(!files.has(path), 'Shared file: ' + path)
    files.add(path)
  }
  assert.equal(git('rev-parse', session.merge + '^2'), session.commit)
  git('merge-base', '--is-ancestor', session.merge, 'HEAD')
  assert.equal(git('diff', '--name-only', session.commit, session.merge, '--',
    ...changed.map(path => ':(top)' + path)), '')
}
const overlap = Math.min(...evidence.sessions.map(s => Date.parse(s.endUTC))) -
  Math.max(...evidence.sessions.map(s => Date.parse(s.startUTC)))
assert.ok(overlap > 0, 'Session windows must overlap')
console.log(JSON.stringify({ overlapMs: overlap, sharedFiles: 0, verifiedFiles: files.size }))
