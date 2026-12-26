import { describe, expect, it } from 'vitest'
import { courses } from '../data/courses.ts'
import type { Course, Grades, Prereq } from '../types.ts'
import { chainLengths, describeMissing, isUnlocked, listRequirements, meetsGrade, planTerms } from './prereqs.ts'

const none: ReadonlySet<string> = new Set()
const unitsOf = () => 3

function course(id: string, prereq: Prereq | null = null): Course {
  return { id, title: id, units: 3, prereqText: '', prereq, source: '' }
}

describe('meetsGrade', () => {
  it('accepts the minimum or better, and rejects worse', () => {
    expect(meetsGrade('C-', 'C-')).toBe(true)
    expect(meetsGrade('A+', 'C-')).toBe(true)
    expect(meetsGrade('D', 'C-')).toBe(false)
    expect(meetsGrade('B', 'B+')).toBe(false)
  })

  it('accepts any passing grade when no minimum is stated', () => {
    expect(meetsGrade('D', null)).toBe(true)
    expect(meetsGrade('F', null)).toBe(false)
  })

  it('rejects a course with no grade', () => {
    expect(meetsGrade(undefined, null)).toBe(false)
  })
})

describe('isUnlocked for CMPT 225', () => {
  const cmpt225 = courses.find((c) => c.id === 'CMPT 225')!
  const cases: [string, Grades, boolean][] = [
    ['nothing', {}, false],
    ['only MACM 101', { 'MACM 101': 'B+' }, false],
    ['MACM 101 + CMPT 125', { 'MACM 101': 'B+', 'CMPT 125': 'C-' }, true],
    ['ENSC 251 + ENSC 252', { 'ENSC 251': 'C-', 'ENSC 252': 'A' }, true],
    ['half of each option', { 'MACM 101': 'A', 'ENSC 251': 'A' }, false],
    ['a D in MACM 101', { 'MACM 101': 'D', 'CMPT 125': 'A' }, false],
  ]
  it.each(cases)('with %s', (_, grades, expected) => {
    expect(isUnlocked(cmpt225, grades, none, unitsOf)).toBe(expected)
  })
})

describe('isUnlocked', () => {
  it('unlocks a course with no prerequisites', () => {
    expect(isUnlocked(course('A 1'), {}, none, unitsOf)).toBe(true)
  })

  it('needs non-course requirements to be ticked off', () => {
    const c = course('A 1', { other: 'One W course' })
    expect(isUnlocked(c, {}, none, unitsOf)).toBe(false)
    expect(isUnlocked(c, {}, new Set(['One W course']), unitsOf)).toBe(true)
  })
})

describe('planTerms', () => {
  const a = course('A 1')
  const b = course('B 1', { course: 'A 1', minGrade: 'C-' })
  const c = course('C 1', { course: 'B 1', minGrade: null })

  it('puts prerequisites in earlier terms, whatever order they are given in', () => {
    expect(planTerms([c, b, a], {}, none, 4, unitsOf)).toEqual({
      terms: [['A 1'], ['B 1'], ['C 1']],
      unplaced: [],
    })
  })

  it('limits the courses in a term', () => {
    const { terms } = planTerms([a, course('A 2'), course('A 3')], {}, none, 2, unitsOf)
    expect(terms).toEqual([['A 1', 'A 2'], ['A 3']])
  })

  it('counts grades already earned', () => {
    expect(planTerms([b], { 'A 1': 'B' }, none, 4, unitsOf).terms).toEqual([['B 1']])
    expect(planTerms([b], { 'A 1': 'D' }, none, 4, unitsOf).unplaced).toEqual(['B 1'])
  })

  it('allows a concurrent course in the same term, but never a later one', () => {
    const lab = course('L 1', { course: 'A 1', minGrade: null, concurrent: true })
    expect(planTerms([lab, a], {}, none, 4, unitsOf).terms).toEqual([['A 1', 'L 1']])
    expect(planTerms([lab, a], {}, none, 1, unitsOf).terms).toEqual([['A 1'], ['L 1']])
  })

  it('reports courses it cannot place, including circular ones', () => {
    const x = course('X 1', { course: 'Y 1', minGrade: null })
    const y = course('Y 1', { course: 'X 1', minGrade: null })
    expect(planTerms([a, x, y], {}, none, 4, unitsOf)).toEqual({
      terms: [['A 1']],
      unplaced: ['X 1', 'Y 1'],
    })
  })
})

describe('planTerms with terms offered', () => {
  const a = course('A 1')
  const b = course('B 1', { course: 'A 1', minGrade: null })
  const even = (_: string, term: number) => term % 2 === 0

  it('waits for a term in which the course runs, leaving others empty', () => {
    expect(planTerms([a, b], {}, none, 4, unitsOf, even).terms).toEqual([['A 1'], [], ['B 1']])
  })

  it('gives up on courses that never run, without empty terms at the end', () => {
    const plan = planTerms([a, b], {}, none, 4, unitsOf, (id) => id === 'A 1')
    expect(plan).toEqual({ terms: [['A 1']], unplaced: ['B 1'] })
  })
})

describe('chainLengths', () => {
  it('counts the longest way through what a course holds up', () => {
    const list = [
      course('A 1'),
      course('B 1', { course: 'A 1', minGrade: null }),
      course('C 1', { any: [{ course: 'A 1', minGrade: null }, { course: 'B 1', minGrade: null }] }),
    ]
    expect(Object.fromEntries(chainLengths(list))).toEqual({ 'A 1': 2, 'B 1': 1, 'C 1': 0 })
  })
})

describe('listRequirements', () => {
  it('finds everything inside nested groups', () => {
    const prereq: Prereq = {
      all: [
        { course: 'A 1', minGrade: null },
        { any: [{ other: 'One W course' }, { course: 'B 1', minGrade: 'C-' }] },
        { units: 60, tick: '60 units' },
      ],
    }
    expect(listRequirements(prereq)).toEqual({
      courses: ['A 1', 'B 1'],
      units: [{ units: 60, tick: '60 units' }],
      others: ['One W course'],
    })
  })
})

describe('describeMissing', () => {
  const c = (course: string) => ({ course, minGrade: 'C-' as const })
  const prereq = { all: [c('A 1'), { any: [c('B 1'), c('X 1')] }, { other: 'Co-op' }] }
  const missing = (grades: Grades, ready: string[] = [], others: string[] = []) =>
    describeMissing(
      prereq,
      { grades, ready: new Set(ready), otherMet: new Set(others), unitsOf },
      new Set(['A 1', 'B 1', 'C 1']),
    )

  it('names only what is missing', () => {
    expect(missing({})).toBe('A 1 and B 1 and "Co-op"')
    expect(missing({ 'A 1': 'A' }, ['B 1'])).toBe('"Co-op"')
    expect(missing({ 'A 1': 'A', 'X 1': 'B' }, [], ['Co-op'])).toBeNull()
  })

  it('says when a grade is too low', () => {
    expect(missing({ 'A 1': 'D' }, ['B 1'], ['Co-op'])).toBe('C- or better in A 1')
  })

  it('groups options', () => {
    const options = { all: [c('A 1'), { any: [c('B 1'), c('C 1')] }] }
    const have = { grades: {}, ready: new Set<string>(), otherMet: new Set<string>(), unitsOf }
    expect(describeMissing(options, have, new Set(['A 1', 'B 1', 'C 1']))).toBe(
      'A 1 and (B 1 or C 1)',
    )
  })

  it('uses brackets only when needed, and leaves out options that cannot be planned', () => {
    const have = { grades: {}, ready: new Set(['A 1']), otherMet: new Set<string>(), unitsOf }
    const known = new Set(['A 1', 'B 1', 'C 1'])
    const either = { any: [c('B 1'), c('C 1')] }
    expect(describeMissing({ all: [c('A 1'), either] }, have, known)).toBe('B 1 or C 1')
    const nested = { any: [{ all: [c('C 1'), { any: [c('B 1'), c('X 1')] }] }, c('Y 1')] }
    expect(describeMissing(nested, have, known)).toBe('C 1 and B 1')
  })
})

describe('units in prerequisites', () => {
  const six = { units: 6, minLevel: 300, subjects: ['CMPT'], tick: '6 upper CMPT' }
  const capstone = course('CMPT 490', six)
  const [a, b, c] = ['CMPT 300', 'CMPT 310', 'CMPT 320'].map((id) => course(id))

  it('counts passed courses of the right level and subject', () => {
    const open = (grades: Grades) => isUnlocked(capstone, grades, none, unitsOf)
    expect(open({ 'CMPT 300': 'D', 'CMPT 310': 'A' })).toBe(true)
    expect(open({ 'CMPT 300': 'F', 'CMPT 310': 'A' })).toBe(false)
    expect(open({ 'CMPT 225': 'A', 'CMPT 310': 'A' })).toBe(false)
    expect(open({ 'MACM 316': 'A', 'CMPT 310': 'A' })).toBe(false)
  })

  it('can be ticked off instead', () => {
    expect(isUnlocked(capstone, {}, new Set(['6 upper CMPT']), unitsOf)).toBe(true)
  })

  it('waits for earlier terms, not courses in the same one', () => {
    expect(planTerms([capstone, a, b], {}, none, 4, unitsOf).terms).toEqual([
      ['CMPT 300', 'CMPT 310'],
      ['CMPT 490'],
    ])
    expect(planTerms([capstone, a, b, c], {}, none, 1, unitsOf).terms).toEqual([
      ['CMPT 300'],
      ['CMPT 310'],
      ['CMPT 490'],
      ['CMPT 320'],
    ])
  })

  it('counts a course being repeated only once', () => {
    const again = course('CMPT 300', null)
    const plan = planTerms([capstone, again], { 'CMPT 300': 'D' }, none, 4, unitsOf)
    expect(plan.unplaced).toEqual(['CMPT 490'])
  })

  it('says how many are missing', () => {
    const missing = (ready: string[]) =>
      describeMissing(six, { grades: {}, otherMet: none, ready: new Set(ready), unitsOf }, none)
    expect(missing([])).toBe('6 upper division CMPT units')
    expect(missing(['CMPT 300'])).toBe('3 more upper division CMPT units')
    expect(missing(['CMPT 300', 'CMPT 310'])).toBeNull()
  })

  it('places CMPT 473 once 15 units are finished', () => {
    const ids = ['CMPT 300', 'CMPT 307', 'CMPT 354', 'CMPT 371', 'CMPT 376W']
    const grades = Object.fromEntries(['CMPT 276', ...ids].map((id) => [id, 'B'])) as Grades
    const cmpt473 = courses.find((x) => x.id === 'CMPT 473')!
    expect(isUnlocked(cmpt473, grades, none, unitsOf)).toBe(true)
    expect(isUnlocked(cmpt473, { ...grades, 'CMPT 300': undefined }, none, unitsOf)).toBe(false)
  })
})
