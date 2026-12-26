import { describe, expect, it } from 'vitest'
import { nextTerm } from '../lib/offerings.ts'
import { compareCalendars, coursesIn } from '../lib/programs.ts'
import type { Program } from '../types.ts'
import catalog from './catalog.json'
import data from './programs.json'

const programs = data as unknown as Program[]

type Json = Record<string, unknown>
const isIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string') && new Set(v).size === v.length
const isPositive = (v: unknown) => typeof v === 'number' && v > 0
const isMissingOr = (check: (v: unknown) => boolean) => (v: unknown) => v === undefined || check(v)

/** Describes what is wrong with a rule, or returns [] if it is well formed. */
function problems(rule: unknown): string[] {
  const bad = [`Not a valid rule: ${JSON.stringify(rule)}`]
  if (typeof rule !== 'object' || rule === null) return bad
  const r = rule as Json
  const only = (...keys: string[]) => Object.keys(r).every((k) => keys.includes(k))

  if ('all' in r) return only('all') && isIds(r.all) ? [] : bad
  if ('count' in r) {
    const ok = only('count', 'of') && isIds(r.of) && isPositive(r.count)
    return ok && (r.count as number) <= (r.of as string[]).length ? [] : bad
  }
  if ('units' in r) {
    const ok =
      only('units', 'minLevel', 'subjects', 'of', 'exclude') &&
      isPositive(r.units) &&
      isMissingOr(isPositive)(r.minLevel) &&
      [r.subjects, r.of, r.exclude].every(isMissingOr(isIds))
    return ok ? [] : bad
  }
  if ('areas' in r) {
    if (!only('areas', 'of', 'mustInclude') || typeof r.of !== 'object' || r.of === null) return bad
    const areas = Object.values(r.of)
    const ids = areas.flat()
    // A course in two areas would be counted twice.
    const ok =
      areas.every(isIds) &&
      new Set(ids).size === ids.length &&
      isPositive(r.areas) &&
      (r.areas as number) <= areas.length &&
      isMissingOr((v) => isIds(v) && v.every((id) => ids.includes(id)))(r.mustInclude)
    return ok ? [] : bad
  }
  if ('either' in r) {
    return only('either') && Array.isArray(r.either) && r.either.length > 1
      ? r.either.flatMap(problems)
      : bad
  }
  return only('manual') && r.manual === true ? [] : bad
}

describe('programs.json', () => {
  it('has no duplicate programs', () => {
    const ids = programs.map((p) => p.id)
    expect(ids).toEqual([...new Set(ids)])
  })

  it('covers each calendar once per program', () => {
    const covered = programs.flatMap((p) => p.calendars.map((c) => `${c}/${p.path}`))
    expect(covered).toEqual([...new Set(covered)])
  })

  it('has every calendar from Fall 2023 on, for each program', () => {
    for (const path of new Set(programs.map((p) => p.path))) {
      const calendars = programs.filter((p) => p.path === path).flatMap((p) => p.calendars)
      calendars.sort(compareCalendars)
      expect(calendars[0]).toBe('2023/fall')
      calendars.slice(1).forEach((c, i) => expect(c).toBe(nextTerm(calendars[i])))
    }
  })

  it('shares one version between calendars with the same text', () => {
    const texts = programs.map((p) => JSON.stringify([p.path, p.text]))
    expect(texts).toEqual([...new Set(texts)])
  })

  describe.each(programs)('$id', (program) => {
    it('lists its calendars in order, including the one in its id', () => {
      expect(program.calendars.every((c) => /^\d{4}\/(spring|summer|fall)$/.test(c))).toBe(true)
      expect(program.calendars).toEqual(program.calendars.toSorted(compareCalendars))
      expect(program.calendars.map((c) => `${c}/${program.path}`)).toContain(program.id)
    })

    it('has requirements', () => {
      expect(program, 'requirements is missing: write it from text').toHaveProperty('requirements')
      expect(program.requirements.length).toBeGreaterThan(0)
      const ids = program.requirements.map((r) => r.id)
      expect(ids).toEqual([...new Set(ids)])
    })

    it.each(program.requirements ?? [])('$id is valid', (requirement) => {
      expect(requirement.id).toMatch(/^[a-z\d-]+$/)
      expect(requirement.title).not.toBe('')
      expect(problems(requirement.rule)).toEqual([])
      const unknown = coursesIn(requirement.rule).filter((id) => !(id in catalog))
      expect(unknown, 'courses missing from catalog.json').toEqual([])
      expect(requirement.text.length).toBeGreaterThan(0)
      const misquoted = requirement.text.filter((line) => !program.text.includes(line))
      expect(misquoted, "lines that aren't in SFU's text").toEqual([])
    })
  })
})
