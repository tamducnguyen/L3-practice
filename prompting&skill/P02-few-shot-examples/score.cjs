const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n').trim()
const prompt = read('prompts/v2.txt')
assert.equal(prompt.replace(/<examples>[\s\S]*?<\/examples>\n\n/, ''), read('prompts/v1.txt'))
const ids = [...read('holdout.txt').matchAll(/^(S\d+) \|/gm)].map(m => m[1])
assert.equal(ids.length, 5)

function layout(text, id) {
  const bullets = text.split('\n').filter(line => line.startsWith('- '))
  return [
    text.startsWith('## ' + id + ' — '),
    /^As an? .+, I want .+ so that .+/m.test(text),
    bullets.length > 0 && bullets.every((line, i) =>
      line.startsWith('- AC' + (i+1) + ': Given ') && /, when .+, then .+/.test(line)),
    /\nOpen question: (None\.|.+\?)$/.test(text)
  ]
}
const examples = [...prompt.matchAll(/<output>\n([\s\S]*?)\n<\/output>/g)]
assert.equal(examples.length, 3)
examples.forEach((m, i) => assert.ok(layout(m[1], 'E' + (i+1)).every(Boolean)))
for (const version of ['v1','v2']) {
  const stories = read('results/' + version + '.md').split(/\n(?=## S\d+)/)
  assert.equal(stories.length, ids.length)
  const totals = [0,0,0,0]
  stories.forEach((story, i) => {
    assert.ok(story.includes(ids[i]))
    layout(story.trim(), ids[i]).forEach((pass, j) => totals[j] += Number(pass))
  })
  console.log(version, 'heading, story, criteria, question', totals, 'total', totals.reduce((a,b)=>a+b), '/ 20')
}
