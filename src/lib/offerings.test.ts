import { describe, expect, it } from 'vitest'
import type { Offerings } from '../types.ts'
import {
  describePattern,
  firstTerm,
  isGone,
  mayRun,
  nextTerm,
  patternOf,
  termName,
  termOn,
  termsFrom,
} from './offerings.ts'

const data: Offerings = {
  source: '',
  fetchedAt: '',
  terms: termsFrom('2024/spring', 10, true), // to 2027/spring
  courses: {
    ALWAYS: termsFrom('2024/spring', 10, true),
    FALL: ['2024/fall', '2025/fall', '2026/fall'],
    ENDED: ['2024/spring', '2024/fall', '2025/fall', '2026/fall'],
    RARE: ['2025/summer'],
    GONE: ['2024/spring', '2024/summer', '2024/fall', '2025/spring'],
    NONE: [],
  },
}

describe('terms', () => {
  it('follow each other', () => {
    expect(nextTerm('2027/spring')).toBe('2027/summer')
    expect(nextTerm('2027/fall')).toBe('2028/spring')
    expect(termName('2027/fall')).toBe('Fall 2027')
  })

  it('are found from a date', () => {
    expect(termOn(new Date(2027, 0, 1))).toBe('2027/spring')
    expect(termOn(new Date(2027, 4, 1))).toBe('2027/summer')
    expect(termOn(new Date(2027, 11, 31))).toBe('2027/fall')
  })

  it('skip summers, except as the first one', () => {
    expect(termsFrom('2027/spring', 3, false)).toEqual(['2027/spring', '2027/fall', '2028/spring'])
    expect(termsFrom('2027/summer', 2, false)).toEqual(['2027/summer', '2027/fall'])
    expect(termsFrom('2027/spring', 2, true)).toEqual(['2027/spring', '2027/summer'])
  })
})

describe('firstTerm', () => {
  it('keeps your choice until that term is over', () => {
    expect(firstTerm('2027/fall', '2027/fall', false)).toBe('2027/fall')
    expect(firstTerm('2027/fall', '2028/spring', true)).toBe('2028/summer')
  })

  it('is the next term by default, skipping summer unless you study then', () => {
    expect(firstTerm(null, '2026/fall', false)).toBe('2027/spring')
    expect(firstTerm(null, '2027/spring', false)).toBe('2027/fall')
    expect(firstTerm(null, '2027/spring', true)).toBe('2027/summer')
  })
})

describe('patternOf', () => {
  it('finds the usual seasons from the last three of each', () => {
    expect(patternOf('ALWAYS', data)?.seasons).toEqual(['spring', 'summer', 'fall'])
    expect(patternOf('FALL', data)).toEqual({ seasons: ['fall'], isRare: false })
    expect(patternOf('ENDED', data)).toEqual({ seasons: ['fall'], isRare: false })
  })

  it('marks courses without a usual season as rare', () => {
    expect(patternOf('RARE', data)).toEqual({ seasons: ['summer'], isRare: true })
  })

  it('says nothing about courses it has no terms for', () => {
    expect(patternOf('NONE', data)).toBeNull()
    expect(patternOf('MISSING', data)).toBeNull()
    expect(mayRun('MISSING', '2030/fall', data)).toBe(true)
  })
})

describe('mayRun', () => {
  it('goes by the season, or by an actual listing', () => {
    expect(mayRun('FALL', '2030/fall', data)).toBe(true)
    expect(mayRun('FALL', '2030/spring', data)).toBe(false)
    expect(mayRun('ENDED', '2024/spring', data)).toBe(true)
  })
})

describe('isGone', () => {
  it('is true after two years without a listing', () => {
    expect(['GONE', 'RARE', 'FALL', 'NONE'].filter((id) => isGone(id, data))).toEqual(['GONE'])
    expect(mayRun('GONE', '2028/spring', data)).toBe(false)
  })
})

describe('describePattern', () => {
  it.each([
    ['ALWAYS', 'Usually runs every term'],
    ['FALL', 'Usually runs in fall only'],
    ['RARE', 'Rarely runs. Most recent listing: Summer 2025'],
    ['GONE', 'Not listed since Spring 2025. Ask an advisor if it will run again or what can replace it'],
    ['NONE', null],
  ])('%s: %s', (id, text) => expect(describePattern(id, data)).toBe(text))
})
