import { GRADES } from '../types.ts'
import type { Course, CourseRequirement, Grade, Grades, Prereq } from '../types.ts'

/** With no stated minimum, any grade except F counts. */
export function meetsGrade(earned: Grade | undefined, minimum: Grade | null): boolean {
  if (earned === undefined || earned === 'F') return false
  return GRADES.indexOf(earned) <= GRADES.indexOf(minimum ?? 'D')
}

/** Walks a requirement, asking `courseMet` about each course in it. */
function isMet(
  prereq: Prereq,
  courseMet: (requirement: CourseRequirement) => boolean,
  otherMet: ReadonlySet<string>,
): boolean {
  if ('all' in prereq) return prereq.all.every((p) => isMet(p, courseMet, otherMet))
  if ('any' in prereq) return prereq.any.some((p) => isMet(p, courseMet, otherMet))
  if ('other' in prereq) return otherMet.has(prereq.other)
  return courseMet(prereq)
}

/** Whether the grades earned so far meet a requirement, or one part of it. */
export function isEarned(prereq: Prereq, grades: Grades, otherMet: ReadonlySet<string>): boolean {
  return isMet(prereq, (r) => meetsGrade(grades[r.course], r.minGrade), otherMet)
}

/** Whether the grades earned so far let you take a course now. */
export function isUnlocked(course: Course, grades: Grades, otherMet: ReadonlySet<string>): boolean {
  return course.prereq === null || isEarned(course.prereq, grades, otherMet)
}

export type TermPlan = {
  /** Course IDs for each term, in order. A term is empty when nothing you need runs in it. */
  terms: string[][]
  /** Courses whose requirements can't be met by the plan and your grades. */
  unplaced: string[]
}

/** After this many terms in a row with nothing to take, every season has been tried. */
const MAX_EMPTY = 3

/**
 * Puts courses in the earliest term possible, at most `maxPerTerm` at a time. When more could be
 * taken, earlier ones in `courses` go first. `runs` says whether a course is offered in a term,
 * counted from 0. Assumes you earn the minimum grade needed in every planned course.
 */
export function planTerms(
  courses: Course[],
  grades: Grades,
  otherMet: ReadonlySet<string>,
  maxPerTerm: number,
  runs: (id: string, term: number) => boolean = () => true,
): TermPlan {
  const terms: string[][] = []
  const finished = new Set<string>()
  let remaining = courses
  let empty = 0

  while (remaining.length > 0 && empty < MAX_EMPTY) {
    const term: string[] = []
    const canTake = (course: Course) =>
      course.prereq === null ||
      isMet(
        course.prereq,
        (r) =>
          meetsGrade(grades[r.course], r.minGrade) ||
          finished.has(r.course) ||
          (r.concurrent === true && term.includes(r.course)),
        otherMet,
      )

    // Search again after each pick, since it may allow a course to be taken alongside it.
    while (term.length < maxPerTerm) {
      const next = remaining.find((c) => !term.includes(c.id) && runs(c.id, terms.length) && canTake(c))
      if (!next) break
      term.push(next.id)
    }

    empty = term.length === 0 ? empty + 1 : 0
    terms.push(term)
    term.forEach((id) => finished.add(id))
    remaining = remaining.filter((c) => !finished.has(c.id))
  }

  return { terms: terms.slice(0, terms.length - empty), unplaced: remaining.map((c) => c.id) }
}

/** How many courses in a row, among those given, each one holds up. */
export function chainLengths(courses: Course[]): Map<string, number> {
  const lengths = new Map<string, number>()
  function lengthOf(id: string, path: string[]): number {
    const known = lengths.get(id)
    if (known !== undefined) return known
    const next = courses.filter(
      (c) => !path.includes(c.id) && listRequirements(c.prereq).courses.includes(id),
    )
    const length = Math.max(0, ...next.map((c) => 1 + lengthOf(c.id, [...path, c.id])))
    lengths.set(id, length)
    return length
  }
  for (const { id } of courses) lengthOf(id, [id])
  return lengths
}

/** Every course and non-course requirement mentioned anywhere in a prerequisite. */
export function listRequirements(prereq: Prereq | null): { courses: string[]; others: string[] } {
  if (prereq === null) return { courses: [], others: [] }
  if ('course' in prereq) return { courses: [prereq.course], others: [] }
  if ('other' in prereq) return { courses: [], others: [prereq.other] }
  const parts = ('all' in prereq ? prereq.all : prereq.any).map(listRequirements)
  return {
    courses: parts.flatMap((p) => p.courses),
    others: parts.flatMap((p) => p.others),
  }
}

/**
 * Says what a course still needs, such as "CMPT 371 and (MACM 201 or CMPT 210)", or null if
 * nothing. `ready` holds courses already placed in the plan. Options outside `known` are left out
 * when there are others, because they can't be planned here.
 */
export function describeMissing(
  prereq: Prereq | null,
  have: { grades: Grades; otherMet: ReadonlySet<string>; ready: ReadonlySet<string> },
  known: ReadonlySet<string>,
): string | null {
  const { grades, otherMet, ready } = have
  const courseMet = (r: CourseRequirement) =>
    ready.has(r.course) || meetsGrade(grades[r.course], r.minGrade)

  const canPlan = (p: Prereq): boolean => {
    if ('course' in p) return known.has(p.course)
    if ('other' in p) return true
    return 'all' in p ? p.all.every(canPlan) : p.any.some(canPlan)
  }

  /** `inside` is the word joining the group this is part of, if any. */
  function describe(p: Prereq, inside: 'and' | 'or' | null): string | null {
    if (isMet(p, courseMet, otherMet)) return null
    if ('other' in p) return `"${p.other}"`
    if ('course' in p) {
      const tooLow = grades[p.course] !== undefined
      return tooLow ? `${p.minGrade ?? 'D'} or better in ${p.course}` : p.course
    }
    const word = 'all' in p ? 'and' : 'or'
    let parts = 'all' in p ? p.all.filter((x) => !isMet(x, courseMet, otherMet)) : p.any
    if (word === 'or' && parts.some(canPlan)) parts = parts.filter(canPlan)
    if (parts.length === 1) return describe(parts[0], inside)
    const text = parts.map((x) => describe(x, word)).join(` ${word} `)
    return inside && inside !== word ? `(${text})` : text
  }
  return prereq && describe(prereq, null)
}
