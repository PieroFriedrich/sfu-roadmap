// Copies a program's requirements from SFU's academic calendar into src/data/programs.json,
// and the title and units of every course it lists into src/data/catalog.json.
// Usage: npm run program:fetch -- 2027/spring computing-science/major/bachelor-of-science-or-bachelor-of-arts
//
// Calendars with the same text share one entry, so they are only translated once.
// It never writes `requirements`: turning SFU's wording into rules takes judgment.
import { readFile, writeFile } from 'node:fs/promises'
import { recordUpdate } from './record-update.mjs'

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

const TERMS = ['spring', 'summer', 'fall']

/** Sorts calendars such as "2027/spring" from oldest to newest. */
function byDate(a, b) {
  const [yearA, termA] = a.split('/')
  const [yearB, termB] = b.split('/')
  return yearA - yearB || TERMS.indexOf(termA) - TERMS.indexOf(termB)
}

const sameText = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Lines removed from `before` and added in `after`, in order, each with the heading it is under. */
function diff(before, after) {
  // common[i][j] is the length of the longest shared sequence of before[i..] and after[j..].
  const common = Array.from({ length: before.length + 1 }, () => Array(after.length + 1).fill(0))
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      common[i][j] =
        before[i] === after[j]
          ? common[i + 1][j + 1] + 1
          : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  const changes = []
  let heading = ''
  for (let i = 0, j = 0; i < before.length || j < after.length; ) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      if (after[j].startsWith('#')) heading = after[j]
      i++
      j++
    } else if (j === after.length || (i < before.length && common[i + 1][j] >= common[i][j + 1])) {
      changes.push({ heading, line: `- ${before[i++]}` })
    } else {
      changes.push({ heading, line: `+ ${after[j++]}` })
    }
  }
  return changes
}

function printChanges(changes) {
  let heading
  for (const change of changes) {
    if (change.heading !== heading) console.log(`\n  ${(heading = change.heading)}`)
    console.log(`  ${change.line}`)
  }
  console.log()
}

async function main() {
  const [calendar, path, ...extra] = process.argv.slice(2)
  if (!/^\d{4}\/(spring|summer|fall)$/.test(calendar ?? '') || !/^[a-z\d-]+(\/[a-z\d-]+)+$/.test(path ?? '') || extra.length) {
    throw new Error('Usage: npm run program:fetch -- 2027/spring computing-science/major/bachelor-of-science-or-bachelor-of-arts')
  }

  const url = `${CALENDAR}/${calendar}/programs/${path}.html`
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`SFU returned ${response.status} for ${url}`)
  const { name, text, catalog: found } = parse(await response.text())

  // Each entry is one version of a program, shared by every calendar with the same text.
  const programs = JSON.parse(await readFile(PROGRAMS, 'utf8'))
  const catalog = JSON.parse(await readFile(CATALOG, 'utf8'))
  const newest = programs.flatMap((p) => p.calendars).sort(byDate).at(-1)
  const versions = programs.filter((p) => p.path === path)
  const holder = versions.find((p) => p.calendars.includes(calendar))
  const match = versions.find((p) => sameText(p.text, text))

  let version = match
  let before // the version to compare a new or changed text with
  if (holder && holder !== match) {
    if (match || holder.calendars.length > 1) {
      throw new Error(
        `SFU changed the ${calendar} page, which shares a saved version with other calendars. ` +
          'Nothing was saved: split that version in programs.json by hand first',
      )
    }
    before = { ...holder }
    version = holder
    delete holder.note
    delete holder.requirements
    Object.assign(holder, { name, text })
  } else if (!match) {
    before = versions
      .filter((p) => p.requirements)
      .map((p) => ({ p, size: diff(p.text, text).length }))
      .sort((a, b) => a.size - b.size || byDate(b.p.calendars.at(-1), a.p.calendars.at(-1)))[0]?.p
    version = { id: `${calendar}/${path}`, path, name, calendars: [calendar], text }
    programs.push(version)
  } else if (!holder) {
    match.calendars = [...match.calendars, calendar].sort(byDate)
  }

  const byKey = (a, b) => a.localeCompare(b, 'en', { numeric: true })
  programs.sort((a, b) => byKey(a.path, b.path) || byDate(a.calendars[0], b.calendars[0]))
  // Course details can change, so an older calendar only fills in what's missing.
  const isNewest = !newest || byDate(calendar, newest) >= 0
  const newCatalog = Object.fromEntries(
    Object.entries(isNewest ? { ...catalog, ...found } : { ...found, ...catalog }).sort(
      ([a], [b]) => byKey(a, b),
    ),
  )
  await writeFile(CATALOG, JSON.stringify(newCatalog, null, 2) + '\n')
  await writeFile(PROGRAMS, JSON.stringify(programs, null, 2) + '\n')
  await recordUpdate('programs')

  console.log(`${name}, ${calendar}: ${Object.keys(found).length} courses listed`)
  const variable = Object.keys(found).filter((c) => found[c].units === null)
  if (variable.length) console.log(`Variable units, not counted automatically: ${variable.join(', ')}`)

  if (version.requirements) {
    console.log(`ALREADY COVERED: same text as version ${version.id}. Nothing to translate.`)
    return
  }
  console.log(`NEXT: write \`requirements\` for version ${version.id}. \`npm test\` fails until you do.`)
  if (!before) return
  if (holder) console.log("SFU changed this page. Use `git diff` to see the old requirements.")
  else console.log(`Closest translated version: ${before.id}`)
  console.log('Changes from it (- removed, + added):')
  printChanges(diff(before.text, text))
}

main().catch((error) => {
  console.error(`Error: ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`)
  process.exitCode = 1
})
