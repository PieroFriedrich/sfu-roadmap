// Records in src/data/updated.json that a data file was updated today. The app shows these dates.
// offerings.json keeps its own date.
import { readFile, writeFile } from 'node:fs/promises'

const FILE = new URL('../src/data/updated.json', import.meta.url)

/** `part` is "courses" or "programs". */
export async function recordUpdate(part) {
  const dates = JSON.parse(await readFile(FILE, 'utf8'))
  dates[part] = new Date().toLocaleDateString('en-CA')
  await writeFile(FILE, JSON.stringify(dates, null, 2) + '\n')
}
