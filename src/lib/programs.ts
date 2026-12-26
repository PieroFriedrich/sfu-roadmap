import type { Catalog, Grades, Program, Requirement, Rule } from '../types.ts'
import { meetsGrade } from './prereqs.ts'
import { countUnits, levelOf } from './units.ts'

export type RuleStatus = {
  met: boolean
  have: number
  need: number
  /** What is being counted. "check" means the user ticks it off. */
  counting: 'courses' | 'units' | 'areas' | 'check'
}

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
    const have = countUnits(rule, Object.keys(grades).filter(passed), (id) => catalog[id]?.units ?? 0)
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

export const GROUPS = {
  lower: 'Lower division',
  upper: 'Upper division',
  check: 'Check yourself',
}
export type GroupId = keyof typeof GROUPS

/** Which part of a program a rule belongs to. Mixed rules count as upper division. */
export function groupOf(rule: Rule): GroupId {
  if ('manual' in rule) return 'check'
  const courses = coursesIn(rule)
  const isLower =
    courses.length > 0
      ? courses.every(isLowerDivision)
      : 'units' in rule && (rule.minLevel ?? 0) < 300
  return isLower ? 'lower' : 'upper'
}

export type RequirementStatus = {
  requirement: Requirement
  /** How it is saved when marked as met by hand. */
  key: string
  status: RuleStatus
  byHand: boolean
  met: boolean
  /** From 0 to 1. Only a met requirement reaches 1. */
  share: number
}

export type GroupStatus = {
  id: GroupId
  name: string
  items: RequirementStatus[]
  met: number
  /** From 0 to 1, including requirements that are partly done. */
  share: number
}

/** Where you stand on every requirement of a program, in groups. Empty groups are left out. */
export function checkProgram(
  program: Program,
  grades: Grades,
  metByHand: string[],
  catalog: Catalog,
): GroupStatus[] {
  const items = program.requirements.map((requirement): RequirementStatus => {
    const key = requirementKey(program, requirement.id)
    const status = checkRule(requirement.rule, grades, catalog)
    const byHand = metByHand.includes(key)
    const met = status.met || byHand
    // Enough courses can still miss one that must be included.
    return { requirement, key, status, byHand, met, share: met ? 1 : Math.min(0.95, status.have / status.need) }
  })
  return (Object.keys(GROUPS) as GroupId[])
    .map((id) => {
      const own = items.filter((i) => groupOf(i.requirement.rule) === id)
      return {
        id,
        name: GROUPS[id],
        items: own,
        met: own.filter((i) => i.met).length,
        share: own.reduce((sum, i) => sum + i.share, 0) / own.length,
      }
    })
    .filter((group) => group.items.length > 0)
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
      if ('areas' in rule) return rule.mustInclude ?? []
      return 'count' in rule && rule.count === rule.of.length ? rule.of : []
    }),
  )
}

/** Whether someone still has to choose a program, or say what high school math they have. */
export function needsFirstSteps(program: Program | undefined, otherMet: ReadonlySet<string>): boolean {
  return !program || otherMet.size === 0
}

/** Splits a name such as "Software Systems Major (Bachelor of Science)" into program and degree. */
export function splitName(name: string): { title: string; degree: string | undefined } {
  const match = name.match(/^(.+?) \((.+)\)$/)
  return { title: match?.[1] ?? name, degree: match?.[2] }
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
