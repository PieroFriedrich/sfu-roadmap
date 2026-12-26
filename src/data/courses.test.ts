import { describe, expect, it } from 'vitest'
import { GRADES } from '../types.ts'
import data from './courses.json'

const COURSE_ID = /^[A-Z]+ \d+[A-Z]*$/

/** Describes what is wrong with a requirement, or returns [] if it is well formed. */
function problems(prereq: unknown): string[] {
  const bad = [`Not a valid requirement: ${JSON.stringify(prereq)}`]
  if (typeof prereq !== 'object' || prereq === null) return bad
  const p = prereq as Record<string, unknown>
  const keys = Object.keys(p).sort().join()

  if (keys === 'all' || keys === 'any') {
    const items = p[keys]
    return Array.isArray(items) && items.length > 0 ? items.flatMap(problems) : bad
  }
  if (keys.split(',').includes('units')) {
    const { units, minLevel, subjects, tick, ...rest } = p
    const ok =
      typeof units === 'number' &&
      units > 0 &&
      typeof tick === 'string' &&
      tick !== '' &&
      (minLevel === undefined || typeof minLevel === 'number') &&
      (subjects === undefined ||
        (Array.isArray(subjects) &&
          subjects.length > 0 &&
          subjects.every((s) => typeof s === 'string' && /^[A-Z]+$/.test(s)))) &&
      Object.keys(rest).length === 0
    return ok ? [] : bad
  }
  if (keys === 'other') return typeof p.other === 'string' && p.other !== '' ? [] : bad
  if (keys === 'course,minGrade' || keys === 'concurrent,course,minGrade') {
    const ok =
      typeof p.course === 'string' &&
      COURSE_ID.test(p.course) &&
      (p.minGrade === null || (GRADES as readonly unknown[]).includes(p.minGrade)) &&
      (!('concurrent' in p) || p.concurrent === true)
    return ok ? [] : bad
  }
  return bad
}

describe('courses.json', () => {
  it('has no duplicate courses', () => {
    const ids = data.map((c) => c.id)
    expect(ids).toEqual([...new Set(ids)])
  })

  it.each(data)('$id is complete', (course) => {
    expect(course.id).toMatch(COURSE_ID)
    expect(course.title).not.toBe('')
    expect(course.units).toBeTypeOf('number')
    expect(course.prereqText).toBeTypeOf('string')
    expect(course.source).toMatch(/^\d{4}\/(spring|summer|fall)\/[a-z]+\/\d+[a-z]*\/[a-z]+\d+$/)
    expect(course, 'prereq is missing: write it from prereqText').toHaveProperty('prereq')
    if (course.prereq !== null) expect(problems(course.prereq)).toEqual([])
  })
})
