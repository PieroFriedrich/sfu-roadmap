import { describe, expect, it } from 'vitest'
import { compareCalendars } from '../lib/programs.ts'
import courses from './courses.json'
import data from './offerings.json'

describe('offerings.json', () => {
  it('says where and when it came from', () => {
    expect(data.source).toMatch(/^https:\/\/www\.sfu\.ca\//)
    expect(data.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('covers at least three years, oldest term first', () => {
    expect(data.terms.length).toBeGreaterThanOrEqual(9)
    for (const term of data.terms) expect(term).toMatch(/^\d{4}\/(spring|summer|fall)$/)
    expect(data.terms).toEqual([...new Set(data.terms)].sort(compareCalendars))
  })

  it.each(Object.entries(data.courses))('%s is a known course with covered terms', (id, terms) => {
    expect(courses.map((c) => c.id)).toContain(id)
    expect(terms).toEqual(data.terms.filter((t) => (terms as string[]).includes(t)))
  })
})
