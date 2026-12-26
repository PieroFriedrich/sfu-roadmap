import type { Catalog, Grades, Program, Rule } from '../types.ts'
import { meetsGrade } from './prereqs.ts'

export type RuleStatus = {
  met: boolean
  have: number
  need: number
  /** What is being counted. "check" means the user ticks it off. */
  counting: 'courses' | 'units' | 'areas' | 'check'
}

/** The number in a course ID, so 105 for "CMPT 105W". */
export const levelOf = (id: string) => parseInt(id.split(' ')[1])

/** 100 and 200-level courses, which SFU calls lower division. */
export const isLowerDivision = (id: string) => levelOf(id) < 300

/** How far the grades earned so far go toward a rule. */
export function checkRule(rule: Rule, grades: Grades, catalog: Catalog): RuleStatus {
  const passed = (id: string) => meetsGrade(grades[id], null)

  if ('all' in rule) {
    const have = rule.all.filter(passed).length
    return { met: have === rule.all.length, have, need: rule.all.length, counting: 'courses' }
  }
  if ('count' in rule) {
    const have = rule.of.filter(passed).length
    return { met: have >= rule.count, have, need: rule.count, counting: 'courses' }
  }
  if ('units' in rule) {
    const counts = (id: string) => {
      const [subject] = id.split(' ')
      return (
        passed(id) &&
        (rule.minLevel === undefined || levelOf(id) >= rule.minLevel) &&
        (rule.subjects?.includes(subject) ?? true) &&
        (rule.of?.includes(id) ?? true) &&
        !rule.exclude?.includes(id)
      )
    }
    const have = Object.keys(grades)
      .filter(counts)
      .reduce((sum, id) => sum + (catalog[id]?.units ?? 0), 0)
    return { met: have >= rule.units, have, need: rule.units, counting: 'units' }
  }
  if ('areas' in rule) {
    const have = Object.values(rule.of).filter((area) => area.some(passed)).length
    const met = have >= rule.areas && (rule.mustInclude ?? []).every(passed)
    return { met, have, need: rule.areas, counting: 'areas' }
  }
  if ('either' in rule) {
    // Show the option that is furthest along.
    const progress = (s: RuleStatus) => (s.met ? 2 : s.have / s.need)
    return rule.either
      .map((option) => checkRule(option, grades, catalog))
      .reduce((best, s) => (progress(s) > progress(best) ? s : best))
  }
  return { met: false, have: 0, need: 1, counting: 'check' }
}

/** Every course named in a rule, without repeats. */
export function coursesIn(rule: Rule): string[] {
  if ('all' in rule) return rule.all
  if ('areas' in rule) return [...new Set(Object.values(rule.of).flat())]
  if ('either' in rule) return [...new Set(rule.either.flatMap(coursesIn))]
  if ('manual' in rule) return []
  return rule.of ?? []
}

/** How a requirement marked as met by hand is saved. */
export function requirementKey(program: Program, requirementId: string): string {
  return `${program.id}#${requirementId}`
}

/**
 * Courses with no alternative, so everyone in the program takes them. Skips requirements marked
 * as met by hand, but a course stays if another requirement also needs it.
 */
export function requiredCourses(program: Program, metByHand: string[]): Set<string> {
  return new Set(
    program.requirements.flatMap(({ id, rule }) => {
      if (metByHand.includes(requirementKey(program, id))) return []
      if ('all' in rule) return rule.all
      return 'count' in rule && rule.count === rule.of.length ? rule.of : []
    }),
  )
}

const TERMS = ['spring', 'summer', 'fall']

/** Sorts calendars such as "2027/spring" from oldest to newest. */
export function compareCalendars(a: string, b: string): number {
  const [yearA, termA] = a.split('/')
  const [yearB, termB] = b.split('/')
  return Number(yearA) - Number(yearB) || TERMS.indexOf(termA) - TERMS.indexOf(termB)
}

export type ProgramChoice = { calendar: string; path: string }

/** Splits a saved choice such as "2027/spring/software-systems/major/bachelor-of-science". */
export function parseChoice(choice: string | null): ProgramChoice | undefined {
  const match = choice?.match(/^(\d{4}\/\w+)\/(.+)$/)
  return match ? { calendar: match[1], path: match[2] } : undefined
}

/** The version of a program that a calendar uses. */
export function findVersion(
  programs: Program[],
  choice: ProgramChoice | undefined,
): Program | undefined {
  return programs.find(
    (p) => p.path === choice?.path && p.calendars.includes(choice.calendar),
  )
}
