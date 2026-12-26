import { describe, expect, it } from 'vitest'
import { isUnlocked, listRequirements, planTerms } from '../lib/prereqs.ts'
import { findVersion, parseChoice, requiredCourses } from '../lib/programs.ts'
import { clean } from '../lib/progress.ts'
import { courses } from './courses.ts'
import { EXAMPLE } from './example.ts'
import { programs, unitsOf } from './programs.ts'
import { lastUpdated, UPDATED } from './updated.ts'

const { grades, included, otherMet } = EXAMPLE
const met = new Set(otherMet)

describe('the example', () => {
  const program = findVersion(programs, parseChoice(EXAMPLE.program))!

  it('uses a real program, real courses and real requirements', () => {
    expect(program).toBeDefined()
    const ids = courses.map((c) => c.id)
    expect(ids).toEqual(expect.arrayContaining([...Object.keys(grades), ...included]))
    const others = courses.flatMap((c) => listRequirements(c.prereq).others)
    expect(others).toEqual(expect.arrayContaining(otherMet))
    expect(clean(EXAMPLE)).toEqual(EXAMPLE)
  })

  it('has only grades in courses this student could take', () => {
    const taken = courses.filter((c) => c.id in grades)
    expect(taken.filter((c) => !isUnlocked(c, grades, met, unitsOf))).toEqual([])
  })

  it('makes a plan with nothing left over', () => {
    const wanted = new Set([...requiredCourses(program, []), ...included])
    const planned = courses.filter((c) => wanted.has(c.id) && !(c.id in grades))
    expect(planTerms(planned, grades, met, 4, unitsOf).unplaced).toEqual([])
  })
})

it('has a valid date for every part of the data', () => {
  for (const { date } of UPDATED) {
    expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(date <= lastUpdated).toBe(true)
  }
})
