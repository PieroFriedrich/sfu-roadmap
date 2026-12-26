import { listRequirements } from '../lib/prereqs.ts'
import { courses } from './courses.ts'

const found = courses.map((c) => listRequirements(c.prereq))
const others = [...new Set(found.flatMap((r) => r.others))]
const isHighSchool = (text: string) => /\b12\b/.test(text)

/** High school courses some first courses ask for, such as "Pre-Calculus 12". */
export const highSchool = others.filter(isHighSchool)

/** Everything else that isn't a course, such as "Computing experience". */
export const notCourses = others.filter((o) => !isHighSchool(o))

/** Each different number of units a course asks for. */
export const unitsNeeded = [
  ...new Map(found.flatMap((r) => r.units).map((u) => [u.tick, u])).values(),
]
