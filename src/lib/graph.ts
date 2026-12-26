import type { Course, Grades, Prereq, Program } from '../types.ts'
import { isEarned, listRequirements, meetsGrade } from './prereqs.ts'
import { coursesIn, isLowerDivision, requirementKey } from './programs.ts'
import type { UnitsOf } from './units.ts'

export type Arrow = {
  from: string
  to: string
  /** False when this is one of several options. */
  required: boolean
}

export type CourseGraph = { courses: Course[]; arrows: Arrow[] }

type Choices = {
  program: Program | undefined
  grades: Grades
  metByHand: string[]
  isPlanned: (id: string) => boolean
  /** Whether SFU has stopped listing a course. */
  hasEnded: (id: string) => boolean
}

/**
 * The courses worth drawing: the program's, or lower-division ones without a program, plus any you
 * plan to take or have a grade in. Once enough options in a choice are picked, the rest are left
 * out. Long lists of electives would crowd the graph, so only the ones you pick are drawn.
 */
export function coursesToShow(courses: Course[], choices: Choices): Course[] {
  const { program, grades, metByHand, isPlanned, hasEnded } = choices
  const picked = (id: string) => meetsGrade(grades[id], null) || isPlanned(id)
  const show = new Set<string>()
  if (!program) courses.forEach((c) => isLowerDivision(c.id) && !hasEnded(c.id) && show.add(c.id))
  for (const { id, rule } of program?.requirements ?? []) {
    if (!('all' in rule || 'count' in rule)) continue
    if (metByHand.includes(requirementKey(program!, id))) continue
    const options = coursesIn(rule)
    const isSettled = 'count' in rule && options.filter(picked).length >= rule.count
    for (const option of options) if (!isSettled || picked(option)) show.add(option)
  }
  return courses.filter((c) => show.has(c.id) || grades[c.id] !== undefined || isPlanned(c.id))
}

/**
 * Drops options that need a course that isn't shown. Returns null when nothing is left. Groups
 * with one option left become that option.
 */
function keepShown(prereq: Prereq, shown: ReadonlySet<string>): Prereq | null {
  if ('course' in prereq) return shown.has(prereq.course) ? prereq : null
  if ('other' in prereq || 'units' in prereq) return prereq
  if ('all' in prereq) {
    const parts = prereq.all.map((p) => keepShown(p, shown))
    return parts.every((p) => p !== null) ? { all: parts } : null
  }
  const options = prereq.any.map((p) => keepShown(p, shown)).filter((p) => p !== null)
  return options.length > 1 ? { any: options } : (options[0] ?? null)
}

/** Courses in a requirement, and whether each has no alternative. */
function arrowsFrom(prereq: Prereq, required: boolean): { from: string; required: boolean }[] {
  if ('course' in prereq) return [{ from: prereq.course, required }]
  if ('other' in prereq || 'units' in prereq) return []
  if ('all' in prereq) return prereq.all.flatMap((p) => arrowsFrom(p, required))
  return prereq.any.flatMap((p) => arrowsFrom(p, false))
}

export function buildGraph(courses: Course[]): CourseGraph {
  const shown = new Set(courses.map((c) => c.id))
  const arrows = courses.flatMap(({ id, prereq }) => {
    const kept = prereq && keepShown(prereq, shown)
    if (!kept) return []
    // A course can appear in several options. It gets one arrow, required if any of them is.
    const found = new Map<string, boolean>()
    for (const { from, required } of arrowsFrom(kept, true)) {
      found.set(from, required || (found.get(from) ?? false))
    }
    return [...found].map(([from, required]) => ({ from, to: id, required }))
  })
  return { courses, arrows }
}

/**
 * Leaves out arrows that other arrows already lead to: with A to B and B to C, A to C adds nothing
 * to the picture. Everything stays connected to the same courses.
 */
export function simplify(arrows: Arrow[]): Arrow[] {
  let kept = arrows
  for (const arrow of arrows) {
    const rest = kept.filter((a) => a !== arrow)
    if (leadsTo(arrow.from, arrow.to, rest)) kept = rest
  }
  return kept
}

function leadsTo(from: string, to: string, arrows: Arrow[]): boolean {
  const reached = new Set([from])
  // A Set also visits what is added while going through it.
  for (const id of reached) for (const a of arrows) if (a.from === id) reached.add(a.to)
  return reached.has(to)
}

/**
 * Courses in steps, for screens too narrow for the graph. Each comes in a later step than
 * everything that leads to it. Courses without arrows are returned on their own.
 */
export function inSteps({ courses, arrows }: CourseGraph): { steps: Course[][]; alone: Course[] } {
  const linked = new Set(arrows.flatMap((a) => [a.from, a.to]))
  const depths = new Map<string, number>()
  function depthOf(id: string, path: string[] = []): number {
    const known = depths.get(id)
    if (known !== undefined) return known
    // If courses ever lead to each other, the way back is ignored.
    const before = arrows.filter((a) => a.to === id && a.from !== id && !path.includes(a.from))
    const depth = Math.max(-1, ...before.map((a) => depthOf(a.from, [...path, id]))) + 1
    depths.set(id, depth)
    return depth
  }
  const steps: Course[][] = []
  for (const course of courses) if (linked.has(course.id)) (steps[depthOf(course.id)] ??= []).push(course)
  return { steps: steps.filter(Boolean), alone: courses.filter((c) => !linked.has(c.id)) }
}

/** Whether something other than a course is still missing, such as units or "One W course". */
export function needsMoreThanCourses(
  course: Course,
  grades: Grades,
  otherMet: ReadonlySet<string>,
  unitsOf: UnitsOf,
): boolean {
  const { units, others } = listRequirements(course.prereq)
  return (
    others.some((o) => !otherMet.has(o)) ||
    units.some((u) => !isEarned(u, grades, otherMet, unitsOf))
  )
}
