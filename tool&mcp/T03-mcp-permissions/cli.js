import { createInterface } from 'node:readline/promises'
import { dispatch } from './host.js'

async function ask(message) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return await ui.question(message + ' Type YES to approve: ') === 'YES'
  } finally {
    ui.close()
  }
}
const [, , name, story] = process.argv
console.log(await dispatch({ name, arguments: { story } }, ask))
