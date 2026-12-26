// Copies a course's facts from SFU's course outlines API into src/data/courses.json.
// Usage: npm run course:fetch -- CMPT 225
//
// It never writes `prereq`: turning SFU's sentence into all/any groups takes judgment.
import { readFile, writeFile } from 'node:fs/promises'
import { recordUpdate } from './record-update.mjs'

const API = 'https://www.sfu.ca/bin/wcm/course-outlines'
const FILE = new URL('../src/data/courses.json', import.meta.url)
const YEARS_TO_SEARCH = 5
const TERMS = ['fall', 'summer', 'spring'] // newest first within a year

/** Returns the parsed JSON, or null when SFU says it doesn't exist. */
async function get(path = '') {
  const response = await fetch(path ? `${API}?${path}` : API, {
    signal: AbortSignal.timeout(20_000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`SFU returned ${response.status} for "${path}"`)
  return response.json()
}

async function findNewestOutline(dept, number) {
  const years = (await get()).map((y) => y.value).sort().reverse().slice(0, YEARS_TO_SEARCH)
  for (const year of years) {
    for (const term of TERMS) {
      const course = `${year}/${term}/${dept}/${number}`
      const sections = await get(course)
      // "e" marks the section you enrol in, as opposed to its labs and tutorials.
      const main = sections?.find((s) => s.classType === 'e')
      if (!main) continue
      const source = `${course}/${main.value}`
      const outline = await get(source)
      // Drafts for future terms have no units and a blank `prerequisites`, which
      // would wrongly look like "no prerequisites", so keep looking.
      if (!outline?.info?.units) {
        console.log(`Skipped ${source}: outline not finished`)
        continue
      }
      return { source, info: outline.info }
    }
  }
  throw new Error(
    `No finished outline for ${dept.toUpperCase()} ${number.toUpperCase()} in SFU's last ${YEARS_TO_SEARCH} years`,
  )
}

async function main() {
  const [dept, number, ...extra] = process.argv.slice(2)
  if (!/^[a-z]+$/i.test(dept ?? '') || !/^\d+[a-z]*$/i.test(number ?? '') || extra.length) {
    throw new Error('Usage: npm run course:fetch -- CMPT 225')
  }

  const { source, info } = await findNewestOutline(dept.toLowerCase(), number.toLowerCase())
  const id = `${dept} ${number}`.toUpperCase()
  const units = Number(info.units)
  if (!info.title || !Number.isFinite(units)) {
    throw new Error(`The outline ${source} has no title or invalid units: "${info.units}"`)
  }
  const prereqText = (info.prerequisites ?? '').trim()

  const courses = JSON.parse(await readFile(FILE, 'utf8'))
  const old = courses.find((c) => c.id === id)
  const keepPrereq = old?.prereq !== undefined && old.prereqText === prereqText

  const course = {
    id,
    title: info.title,
    units,
    prereqText,
    ...(keepPrereq && { prereq: old.prereq }),
    source,
  }
  const updated = [...courses.filter((c) => c.id !== id), course].sort((a, b) =>
    a.id.localeCompare(b.id, 'en', { numeric: true }),
  )
  await writeFile(FILE, JSON.stringify(updated, null, 2) + '\n')
  await recordUpdate('courses')

  console.log(`${old ? 'Updated' : 'Added'} ${id} from ${source}`)
  console.log(`Prerequisites: ${prereqText || '(none stated)'}`)
  if (info.corequisites) console.log(`Corequisites: ${info.corequisites}`)
  if (!keepPrereq) {
    if (old?.prereq !== undefined) console.log(`SFU's text changed. It was: ${old.prereqText}`)
    console.log('NEXT: write `prereq` for this course. `npm test` fails until you do.')
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`)
  process.exitCode = 1
})
