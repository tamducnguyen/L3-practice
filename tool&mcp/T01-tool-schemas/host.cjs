const Ajv = require('ajv')
const fs = require('node:fs')
const path = require('node:path')
const tool = require('./tool.json')

const ajv = new Ajv({ strict: true, allErrors: true, ownProperties: true })
const validCall = ajv.compile({
  type: 'object',
  required: ['name', 'arguments'],
  properties: { name: { const: tool.name }, arguments: tool.inputSchema },
  additionalProperties: false
})

const folder = path.resolve(__dirname, '../../prompting&skill/S06-skill-instructions-workflows-and-feedback-loops/logs')
const files = new Map(['US-OPP-006.1', 'US-OPP-006.2', 'US-OPP-008.1']
  .map(id => [id, path.join(folder, id + '.json')]))

function fail(code, reason, executed = false) {
  return { executed, result: { is_error: true, code, reason } }
}

function dispatch(raw, { read = fs.readFileSync, expectedStory } = {}) {
  let call
  try {
    call = JSON.parse(raw)
  } catch {
    return fail('INVALID_JSON', 'Send one JSON object with name and arguments. Omit Markdown.')
  }
  if (!validCall(call)) {
    const details = validCall.errors.map(e => (e.instancePath || 'call') + ' ' + e.message)
    return fail('INVALID_CALL', details.join('. ') +
      '. Use get_report_status with only arguments.story_id, a string like US-OPP-006.2.')
  }

  const id = call.arguments.story_id
  if (expectedStory !== undefined && id !== expectedStory) {
    return fail('STORY_MISMATCH', 'Use the story ID from the request. Preserve its numeric suffix exactly.')
  }
  if (!files.has(id)) {
    return fail('NOT_IN_SNAPSHOT', 'No saved report for this ID. Available IDs: ' + [...files.keys()].join(', '))
  }
  try {
    const item = JSON.parse(read(files.get(id), 'utf8'))
    if (item.story !== id || !['clean','corrected_preview','review_required'].includes(item.status)) {
      return fail('INVALID_SNAPSHOT', 'Ask the maintainer to verify the saved report.', true)
    }
    return { executed: true, result: { is_error: false, story_id: id, status: item.status, source: 'S06 snapshot' } }
  } catch {
    return fail('READ_FAILED', 'The saved report is unavailable or invalid. Check the local S06 files.', true)
  }
}

module.exports = { dispatch }
if (require.main === module) {
  const outcome = dispatch(fs.readFileSync(0, 'utf8'))
  console.log(JSON.stringify(outcome, null, 2))
  process.exitCode = outcome.result.is_error ? 1 : 0
}
