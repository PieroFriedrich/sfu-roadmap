// Copies a program's requirements from SFU's academic calendar into src/data/programs.json,
// and the title and units of every course it lists into src/data/catalog.json.
// Usage: npm run program:fetch -- 2027/spring computing-science/major/bachelor-of-science-or-bachelor-of-arts
//
// It never writes `requirements`: turning SFU's wording into rules takes judgment.
import { readFile, writeFile } from 'node:fs/promises'

const CALENDAR = 'https://www.sfu.ca/students/calendar'
const PROGRAMS = new URL('../src/data/programs.json', import.meta.url)
const CATALOG = new URL('../src/data/catalog.json', import.meta.url)
/** Sections about getting in or optional extras, not about graduating. */
const SKIPPED_SECTIONS = /^(Admission Requirements|Co-operative Education.*)$/i

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', eacute: 'é' }

/** HTML to plain text on one line. */
function plain(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code) => {
      if (code[0] !== '#') return ENTITIES[code] ?? all
      return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)))
    })
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:)])/g, '$1')
    .trim()
}

/** Index just past the </div> that closes the <div> starting at `start`. */
function endOfDiv(html, start) {
  const tags = /<(\/?)div\b[^>]*>/gi
  tags.lastIndex = start
  let depth = 0
  for (let tag; (tag = tags.exec(html)); ) {
    depth += tag[1] ? -1 : 1
    if (depth === 0) return tags.lastIndex
  }
  throw new Error('The page has an unclosed section, so it cannot be read safely')
}

/** Replaces every <div class="..."> block using `replace`. */
function replaceDivs(html, className, replace) {
  const open = `<div class="${className}">`
  let result = ''
  let at = 0
  for (let start; (start = html.indexOf(open, at)) !== -1; ) {
    const end = endOfDiv(html, start)
    result += html.slice(at, start) + replace(html.slice(start, end))
    at = end
  }
  return result + html.slice(at)
}

/** Reads a calendar page into its name, its lines of text, and the courses it lists. */
function parse(page) {
  // The site's own header has an <h1> too; the program's is the last one.
  const start = page.lastIndexOf('<h1')
  const end = page.indexOf('<footer')
  if (start === -1 || end === -1) throw new Error('The page is not laid out like a program page')

  const catalog = {}
  let html = page.slice(start, end).replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, '')
  html = replaceDivs(html, 'course', (block) => {
    // One block can hold several courses, such as "CMPT 494 and CMPT 495".
    const links = block.match(/<a class="course-link"[\s\S]*?<\/a>/g) ?? []
    if (links.length === 0) throw new Error(`Could not read a course: ${plain(block).slice(0, 80)}`)
    for (const link of links) {
      const id = plain(link).match(/^[A-Z]+ \d+[A-Z]*/)?.[0]
      const title = plain(link.match(/class="course-title">([\s\S]*?)<\/span>/)?.[1] ?? '')
      const units = plain(link.match(/class="units">([\s\S]*?)<\/span>/)?.[1] ?? '').replace(/[()]/g, '')
      if (!id || !title || !units) throw new Error(`Could not read a course: ${plain(link)}`)
      // Courses with variable units, such as "1-5", can't be counted automatically.
      catalog[id] = { title, units: /^\d+(\.\d+)?$/.test(units) ? Number(units) : null }
    }
    return `<p>${replaceDivs(block, 'course-description', () => '')}</p>`
  })

  // <title> reads "Name - Spring Calendar - Simon Fraser University".
  const name = plain(page.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').split(/ - \w+ Calendar/)[0]
  const text = []
  let skipping = false
  for (const chunk of html.replace(/<h1[\s\S]*?<\/h1>/, '').split(/(?=<h[2-6]\b)|<\/(?:p|li|div|h[2-6]|tr)>|<br\s*\/?>/i)) {
    const line = plain(chunk)
    if (!line) continue
    const level = chunk.match(/<h([2-6])\b/i)?.[1]
    if (level === '2') skipping = SKIPPED_SECTIONS.test(line)
    if (!skipping) text.push(level ? `${'#'.repeat(level)} ${line}` : line)
  }
  if (!name || Object.keys(catalog).length === 0) throw new Error('No program name or courses found on the page')
  return { name, text, catalog }
}

async function main() {
  const [calendar, path, ...extra] = process.argv.slice(2)
  if (!/^\d{4}\/(spring|summer|fall)$/.test(calendar ?? '') || !/^[a-z\d-]+(\/[a-z\d-]+)+$/.test(path ?? '') || extra.length) {
    throw new Error('Usage: npm run program:fetch -- 2027/spring computing-science/major/bachelor-of-science-or-bachelor-of-arts')
  }

  const source = `${CALENDAR}/${calendar}/programs/${path}.html`
  const response = await fetch(source, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`SFU returned ${response.status} for ${source}`)
  const { name, text, catalog: found } = parse(await response.text())

  const id = `${calendar}/${path}`
  const programs = JSON.parse(await readFile(PROGRAMS, 'utf8'))
  const catalog = JSON.parse(await readFile(CATALOG, 'utf8'))
  const old = programs.find((p) => p.id === id)
  const keep = old?.requirements !== undefined && JSON.stringify(old.text) === JSON.stringify(text)

  const program = { id, name, calendar, source, text, ...(keep && { note: old.note, requirements: old.requirements }) }
  const byKey = (a, b) => a.localeCompare(b, 'en', { numeric: true })
  const newPrograms = [...programs.filter((p) => p.id !== id), program].sort((a, b) => byKey(a.id, b.id))
  const newCatalog = Object.fromEntries(
    Object.entries({ ...catalog, ...found }).sort(([a], [b]) => byKey(a, b)),
  )
  await writeFile(CATALOG, JSON.stringify(newCatalog, null, 2) + '\n')
  await writeFile(PROGRAMS, JSON.stringify(newPrograms, null, 2) + '\n')

  console.log(`${old ? 'Updated' : 'Added'} ${name} from ${source}`)
  console.log(`Courses listed: ${Object.keys(found).length}`)
  const variable = Object.keys(found).filter((c) => found[c].units === null)
  if (variable.length) console.log(`Variable units, not counted automatically: ${variable.join(', ')}`)
  if (!keep) {
    if (old?.requirements !== undefined) console.log("SFU's text changed. Use `git diff` to see how.")
    console.log('NEXT: write `requirements` for this program. `npm test` fails until you do.')
  }
}

main().catch((error) => {
  console.error(`Error: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`)
  process.exitCode = 1
})
