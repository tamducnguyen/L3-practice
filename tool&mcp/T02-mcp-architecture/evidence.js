import { writeFile } from 'node:fs/promises'
import { run } from './host.js'

const session = await run('006')
await writeFile(new URL('session.json', import.meta.url), JSON.stringify(session, null, 2) + '\n')
console.log('Saved session.json')
