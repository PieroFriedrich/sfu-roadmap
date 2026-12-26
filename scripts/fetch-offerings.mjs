// Copies the terms each course was listed in from SFU's course outlines API into
// src/data/offerings.json, for every course in courses.json. Replaces the whole file.
// Usage: npm run offerings:fetch
import { readFile, writeFile } from 'node:fs/promises'

const API = 'https://www.sfu.ca/bin/wcm/course-outlines'
const COURSES = new URL('../src/data/courses.json', import.meta.url)
const FILE = new URL('../src/data/offerings.json', import.meta.url)
const PAST_YEARS = 4 // besides this year, and any later terms SFU has published
const TERMS = ['spring', 'summer', 'fall']
const AT_ONCE = 5

/** Returns the parsed JSON, or an empty list when SFU says it doesn't exist. */
async function get(path) {
  const response = await fetch(`${API}?${path}`, { signal: AbortSignal.timeout(20_000) })
  if (response.status === 404) return []
  if (!response.ok) throw new Error(`SFU returned ${response.status} for "${path}"`)
  return response.json()
}

async function main() {
  const ids = JSON.parse(await readFile(COURSES, 'utf8')).map((c) => c.id)
  const subjects = [...new Set(ids.map((id) => id.split(' ')[0]))]
  const thisYear = new Date().getFullYear()
  const terms = []
  for (let year = thisYear - PAST_YEARS; year <= thisYear + 1; year++) {
    for (const term of TERMS) terms.push(`${year}/${term}`)
  }

  const listed = new Set() // such as "2027/spring CMPT 225"
  const published = new Set()
  const requests = terms.flatMap((term) => subjects.map((subject) => ({ term, subject })))
  async function work() {
    for (let next = requests.shift(); next; next = requests.shift()) {
      const { term, subject } = next
      for (const { value } of await get(`${term}/${subject.toLowerCase()}`)) {
        published.add(term)
        listed.add(`${term} ${subject} ${value.toUpperCase()}`)
      }
    }
  }
  // One failure stops everything, so a file with gaps is never saved.
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  if (published.size < PAST_YEARS * TERMS.length) {
    throw new Error(`SFU listed only ${published.size} terms, so nothing was saved`)
  }

  const covered = terms.filter((t) => published.has(t))
  const offerings = {
    source: API,
    fetchedAt: new Date().toLocaleDateString('en-CA'),
    terms: covered,
    courses: Object.fromEntries(
      ids.map((id) => [id, covered.filter((term) => listed.has(`${term} ${id}`))]),
    ),
  }
  // One line per course, so changes are easy to review.
  const text = JSON.stringify(offerings, null, 2).replace(/\[[^[\]]*\]/g, (list) =>
    list.replace(/\s+/g, ' ').replace('[ ', '[').replace(' ]', ']'),
  )
  await writeFile(FILE, text + '\n')

  console.log(`Saved ${ids.length} courses, ${covered[0]} to ${covered.at(-1)}`)
  const none = ids.filter((id) => offerings.courses[id].length === 0)
  if (none.length > 0) console.log(`Never listed: ${none.join(', ')}`)
}

main().catch((error) => {
  console.error(`Error: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`)
  process.exitCode = 1
})
