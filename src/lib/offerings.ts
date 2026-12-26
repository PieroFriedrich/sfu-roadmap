import type { Offerings } from '../types.ts'
import { compareCalendars } from './programs.ts'

export const SEASONS = ['spring', 'summer', 'fall'] as const
export type Season = (typeof SEASONS)[number]

/** A season counts as usual when a course was listed in this many of its last few terms. */
const USUAL = 2
const LAST = 3
/** A course not listed in this many terms, or two years, may have been replaced. */
const GONE = 6

const parts = (term: string) => {
  const [year, season] = term.split('/')
  return { year: Number(year), season: season as Season }
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1)

/** "2027/spring" as "Spring 2027". */
export function termName(term: string): string {
  const { year, season } = parts(term)
  return `${capital(season)} ${year}`
}

/** The term in progress on a date. Terms start in January, May and September. */
export function termOn(date: Date): string {
  return `${date.getFullYear()}/${SEASONS[Math.floor(date.getMonth() / 4)]}`
}

export function nextTerm(term: string): string {
  const { year, season } = parts(term)
  return season === 'fall' ? `${year + 1}/spring` : `${year}/${SEASONS[SEASONS.indexOf(season) + 1]}`
}

/** The first `count` terms from `start`. Without summers, only `start` itself may be one. */
export function termsFrom(start: string, count: number, summers: boolean): string[] {
  const terms = [start]
  for (let term = nextTerm(start); terms.length < count; term = nextTerm(term)) {
    if (summers || parts(term).season !== 'summer') terms.push(term)
  }
  return terms
}

/** Where the plan starts: your choice, or the next term if that is missing or already over. */
export function firstTerm(saved: string | null, today: string, summers: boolean): string {
  if (saved && compareCalendars(saved, today) >= 0) return saved
  const next = nextTerm(today)
  return !summers && parts(next).season === 'summer' ? nextTerm(next) : next
}

export type Pattern = {
  /** Seasons it usually runs in, or every season it ever ran in when it is rare. */
  seasons: Season[]
  /** Listed too seldom for any season to be usual. */
  isRare: boolean
}

/** When a course tends to run, or null when SFU's lists don't say. */
export function patternOf(id: string, { terms, courses }: Offerings): Pattern | null {
  const listed = courses[id] ?? []
  if (listed.length === 0) return null
  const of = (season: Season, from: string[]) => from.filter((t) => parts(t).season === season)
  const usual = SEASONS.filter(
    (s) => of(s, terms).slice(-LAST).filter((t) => listed.includes(t)).length >= USUAL,
  )
  if (usual.length > 0) return { seasons: usual, isRare: false }
  return { seasons: SEASONS.filter((s) => of(s, listed).length > 0), isRare: true }
}

/** Whether SFU has stopped listing a course. It may come back, but nobody should plan on it. */
export function isGone(id: string, { terms, courses }: Offerings): boolean {
  const listed = courses[id] ?? []
  return listed.length > 0 && !terms.slice(-GONE).some((t) => listed.includes(t))
}

/** Whether to expect a course in a term. True when nothing is known about the course. */
export function mayRun(id: string, term: string, offerings: Offerings): boolean {
  if (isGone(id, offerings)) return false
  const pattern = patternOf(id, offerings)
  return (
    pattern === null ||
    pattern.seasons.includes(parts(term).season) ||
    (offerings.courses[id] ?? []).includes(term)
  )
}

/** Such as "Usually runs in fall and spring", or null when nothing is known. */
export function describePattern(id: string, offerings: Offerings): string | null {
  const pattern = patternOf(id, offerings)
  if (!pattern) return null
  const { seasons, isRare } = pattern
  const last = termName(offerings.courses[id]!.at(-1)!)
  if (isGone(id, offerings)) return `Not listed since ${last}. Ask an advisor if it will run again or what can replace it`
  if (isRare) return `Rarely runs. Most recent listing: ${last}`
  if (seasons.length === SEASONS.length) return 'Usually runs every term'
  return `Usually runs in ${seasons.join(' and ')}${seasons.length === 1 ? ' only' : ''}`
}
