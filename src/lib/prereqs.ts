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

/** Whether the grades earned so far let you take a course now. */
export function isUnlocked(course: Course, grades: Grades, otherMet: ReadonlySet<string>): boolean {
  return (
    course.prereq === null ||
    isMet(course.prereq, (r) => meetsGrade(grades[r.course], r.minGrade), otherMet)
  )
}

export type TermPlan = {
  /** Course IDs for each term, in order. */
  terms: string[][]
  /** Courses whose requirements can't be met by the plan and your grades. */
  unplaced: string[]
}

/**
 * Puts courses in the earliest term possible, at most `maxPerTerm` at a time.
 * Assumes you earn the minimum grade needed in every planned course.
 */
export function planTerms(
  courses: Course[],
  grades: Grades,
  otherMet: ReadonlySet<string>,
  maxPerTerm: number,
): TermPlan {
  const terms: string[][] = []
  const finished = new Set<string>()
  let remaining = courses

  while (remaining.length > 0) {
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
      const next = remaining.find((c) => !term.includes(c.id) && canTake(c))
      if (!next) break
      term.push(next.id)
    }

    if (term.length === 0) break
    terms.push(term)
    term.forEach((id) => finished.add(id))
    remaining = remaining.filter((c) => !finished.has(c.id))
  }

  return { terms, unplaced: remaining.map((c) => c.id) }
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
