import { GRADES } from '../types.ts'
import type { Course, CourseRequirement, Grade, Grades, Prereq, UnitsRequirement } from '../types.ts'
import { countUnits, describeUnits } from './units.ts'
import type { UnitsOf } from './units.ts'

/** With no stated minimum, any grade except F counts. */
export function meetsGrade(earned: Grade | undefined, minimum: Grade | null): boolean {
  if (earned === undefined || earned === 'F') return false
  return GRADES.indexOf(earned) <= GRADES.indexOf(minimum ?? 'D')
}

/** Courses with a grade that earns units. */
export function passedCourses(grades: Grades): string[] {
  return Object.keys(grades).filter((id) => meetsGrade(grades[id], null))
}

type Have = {
  courseMet: (requirement: CourseRequirement) => boolean
  /** Units finished before the term, of the kind asked for. */
  unitsFor: (requirement: UnitsRequirement) => number
  otherMet: ReadonlySet<string>
}

/** Walks a requirement, checking each part of it against what you have. */
function isMet(prereq: Prereq, have: Have): boolean {
  if ('all' in prereq) return prereq.all.every((p) => isMet(p, have))
  if ('any' in prereq) return prereq.any.some((p) => isMet(p, have))
  if ('other' in prereq) return have.otherMet.has(prereq.other)
  if ('units' in prereq) {
    return have.otherMet.has(prereq.tick) || have.unitsFor(prereq) >= prereq.units
  }
  return have.courseMet(prereq)
}

/** Whether the grades earned so far meet a requirement, or one part of it. */
export function isEarned(
  prereq: Prereq,
  grades: Grades,
  otherMet: ReadonlySet<string>,
  unitsOf: UnitsOf,
): boolean {
  return isMet(prereq, {
    courseMet: (r) => meetsGrade(grades[r.course], r.minGrade),
    unitsFor: (r) => countUnits(r, passedCourses(grades), unitsOf),
    otherMet,
  })
}

/** Whether the grades earned so far let you take a course now. */
export function isUnlocked(
  course: Course,
  grades: Grades,
  otherMet: ReadonlySet<string>,
  unitsOf: UnitsOf,
): boolean {
  return course.prereq === null || isEarned(course.prereq, grades, otherMet, unitsOf)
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
  unitsOf: UnitsOf,
  runs: (id: string, term: number) => boolean = () => true,
): TermPlan {
  const terms: string[][] = []
  const passed = passedCourses(grades)
  const finished = new Set<string>()
  let remaining = courses
  let empty = 0

  while (remaining.length > 0 && empty < MAX_EMPTY) {
    const term: string[] = []
    const canTake = (course: Course) =>
      course.prereq === null ||
      isMet(course.prereq, {
        courseMet: (r) =>
          meetsGrade(grades[r.course], r.minGrade) ||
          finished.has(r.course) ||
          (r.concurrent === true && term.includes(r.course)),
        unitsFor: (r) => countUnits(r, [...passed, ...finished], unitsOf),
        otherMet,
      })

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

/** Everything mentioned anywhere in a prerequisite, by kind. */
export function listRequirements(prereq: Prereq | null): {
  courses: string[]
  units: UnitsRequirement[]
  others: string[]
} {
  const none = { courses: [], units: [], others: [] }
  if (prereq === null) return none
  if ('course' in prereq) return { ...none, courses: [prereq.course] }
  if ('units' in prereq) return { ...none, units: [prereq] }
  if ('other' in prereq) return { ...none, others: [prereq.other] }
  const parts = ('all' in prereq ? prereq.all : prereq.any).map(listRequirements)
  return {
    courses: parts.flatMap((p) => p.courses),
    units: parts.flatMap((p) => p.units),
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
  have: {
    grades: Grades
    otherMet: ReadonlySet<string>
    ready: ReadonlySet<string>
    unitsOf: UnitsOf
  },
  known: ReadonlySet<string>,
): string | null {
  const { grades, ready } = have
  const met = (p: Prereq) =>
    isMet(p, {
      courseMet: (r) => ready.has(r.course) || meetsGrade(grades[r.course], r.minGrade),
      unitsFor,
      otherMet: have.otherMet,
    })
  const unitsFor = (r: UnitsRequirement) =>
    countUnits(r, [...passedCourses(grades), ...ready], have.unitsOf)

  const canPlan = (p: Prereq): boolean => {
    if ('course' in p) return known.has(p.course)
    if ('other' in p || 'units' in p) return true
    return 'all' in p ? p.all.every(canPlan) : p.any.some(canPlan)
  }

  /** `inside` is the word joining the group this is part of, if any. */
  function describe(p: Prereq, inside: 'and' | 'or' | null): string | null {
    if (met(p)) return null
    if ('other' in p) return `"${p.other}"`
    if ('units' in p) {
      const have = unitsFor(p)
      return `${p.units - have}${have > 0 ? ' more' : ''} ${describeUnits(p)}`
    }
    if ('course' in p) {
      const tooLow = grades[p.course] !== undefined
      return tooLow ? `${p.minGrade ?? 'D'} or better in ${p.course}` : p.course
    }
    const word = 'all' in p ? 'and' : 'or'
    let parts = 'all' in p ? p.all.filter((x) => !met(x)) : p.any
    if (word === 'or' && parts.some(canPlan)) parts = parts.filter(canPlan)
    if (parts.length === 1) return describe(parts[0], inside)
    const text = parts.map((x) => describe(x, word)).join(` ${word} `)
    return inside && inside !== word ? `(${text})` : text
  }
  return prereq && describe(prereq, null)
}
