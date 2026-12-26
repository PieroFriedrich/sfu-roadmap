import { describe, expect, it } from 'vitest'
import { catalog as realCatalog, programs } from '../data/programs.ts'
import type { Catalog, Grades, Program, Rule } from '../types.ts'
import {
  checkProgram,
  checkRule,
  compareCalendars,
  coursesIn,
  findVersion,
  groupOf,
  needsFirstSteps,
  parseChoice,
  requiredCourses,
  splitName,
} from './programs.ts'

const catalog: Catalog = {
  'CMPT 225': { title: '', units: 3 },
  'CMPT 307': { title: '', units: 3 },
  'CMPT 376W': { title: '', units: 3 },
  'CMPT 415': { title: '', units: 3 },
  'CMPT 431': { title: '', units: 3 },
  'CMPT 499': { title: '', units: null },
  'MACM 316': { title: '', units: 3 },
}

const cases: [string, Rule, Grades, met: boolean, have: number, need: number][] = [
  ['all: none', { all: ['A 1', 'B 1'] }, {}, false, 0, 2],
  ['all: some', { all: ['A 1', 'B 1'] }, { 'A 1': 'B' }, false, 1, 2],
  ['all: an F does not count', { all: ['A 1', 'B 1'] }, { 'A 1': 'B', 'B 1': 'F' }, false, 1, 2],
  ['all: every course', { all: ['A 1', 'B 1'] }, { 'A 1': 'B', 'B 1': 'D' }, true, 2, 2],
  ['count: too few', { count: 2, of: ['A 1', 'B 1', 'C 1'] }, { 'A 1': 'B' }, false, 1, 2],
  ['count: enough', { count: 1, of: ['A 1', 'B 1'] }, { 'B 1': 'B' }, true, 1, 1],
  ['units: skips lower levels', { units: 6, minLevel: 300 }, { 'CMPT 225': 'A', 'CMPT 307': 'A' }, false, 3, 6],
  ['units: reads levels like 376W', { units: 3, minLevel: 300 }, { 'CMPT 376W': 'A' }, true, 3, 3],
  ['units: filters subjects', { units: 3, subjects: ['CMPT'] }, { 'MACM 316': 'A' }, false, 0, 3],
  ['units: any listed subject', { units: 6, subjects: ['CMPT', 'MACM'] }, { 'MACM 316': 'A', 'CMPT 307': 'B' }, true, 6, 6],
  ['units: skips exclusions', { units: 3, exclude: ['CMPT 415'] }, { 'CMPT 415': 'A' }, false, 0, 3],
  ['units: only listed courses', { units: 3, of: ['CMPT 431'] }, { 'CMPT 307': 'A' }, false, 0, 3],
  ['units: ignores F, variable and unknown units', { units: 3 }, { 'CMPT 307': 'F', 'CMPT 499': 'A', 'X 1': 'A' }, false, 0, 3],
  ['areas: two in one area count once', { areas: 2, of: { x: ['A 1', 'B 1'], y: ['C 1'] } }, { 'A 1': 'A', 'B 1': 'A' }, false, 1, 2],
  ['areas: enough', { areas: 2, of: { x: ['A 1'], y: ['C 1'] } }, { 'A 1': 'A', 'C 1': 'A' }, true, 2, 2],
  ['areas: enough, but without a course that must be included', { areas: 1, of: { x: ['A 1'], y: ['C 1'] }, mustInclude: ['C 1'] }, { 'A 1': 'A' }, false, 1, 1],
  ['either: a met option wins', { either: [{ all: ['A 1', 'B 1'] }, { count: 1, of: ['C 1'] }] }, { 'A 1': 'A', 'C 1': 'A' }, true, 1, 1],
  ['either: halves of two options are not enough', { either: [{ all: ['A 1', 'B 1'] }, { count: 2, of: ['C 1', 'D 1'] }] }, { 'A 1': 'A', 'C 1': 'A' }, false, 1, 2],
  ['manual: never met on its own', { manual: true }, { 'A 1': 'A' }, false, 0, 1],
]

describe('checkRule', () => {
  it.each(cases)('%s', (_, rule, grades, met, have, need) => {
    expect(checkRule(rule, grades, catalog)).toMatchObject({ met, have, need })
  })
})

describe('coursesIn', () => {
  it('finds courses in nested rules without repeats', () => {
    const rule: Rule = {
      either: [{ all: ['A 1', 'B 1'] }, { areas: 1, of: { x: ['B 1'], y: ['C 1'] } }],
    }
    expect(coursesIn(rule)).toEqual(['A 1', 'B 1', 'C 1'])
  })
})

describe('requiredCourses', () => {
  const program = {
    id: '2027/spring/a/b',
    requirements: [
      { id: 'core', rule: { all: ['A 1'] } },
      { id: 'choice', rule: { count: 1, of: ['B 1', 'C 1'] } },
      { id: 'single', rule: { count: 1, of: ['D 1'] } },
      { id: 'areas', rule: { areas: 1, of: { x: ['A 1', 'F 1'] }, mustInclude: ['A 1'] } },
      { id: 'overlap', rule: { all: ['A 1', 'E 1'] } },
    ],
  } as unknown as Program
  const required = (...metByHand: string[]) => [...requiredCourses(program, metByHand)]

  it('leaves out courses that are only one of several choices', () => {
    expect(required()).toEqual(['A 1', 'D 1', 'E 1'])
  })

  it('leaves out courses whose requirement is marked as met', () => {
    expect(required('2027/spring/a/b#single')).toEqual(['A 1', 'E 1'])
  })

  it('keeps a course that another requirement still needs', () => {
    expect(required('2027/spring/a/b#overlap')).toEqual(['A 1', 'D 1'])
  })

  it("ignores another program's marks", () => {
    expect(required('2027/spring/c/d#single')).toEqual(['A 1', 'D 1', 'E 1'])
  })
})

describe('splitName', () => {
  it('separates the degree', () => {
    expect(splitName('A Major (Bachelor of Science)')).toEqual({ title: 'A Major', degree: 'Bachelor of Science' })
    expect(splitName('A Minor')).toEqual({ title: 'A Minor', degree: undefined })
  })
})

describe('needsFirstSteps', () => {
  it('is over once there is a program and something ticked off', () => {
    const program = {} as Program
    expect(needsFirstSteps(undefined, new Set(['x']))).toBe(true)
    expect(needsFirstSteps(program, new Set())).toBe(true)
    expect(needsFirstSteps(program, new Set(['x']))).toBe(false)
  })
})

describe('versions', () => {
  const version = (path: string, calendars: string[]) => ({ path, calendars }) as Program
  const old = version('a/b', ['2025/fall', '2026/spring'])
  const current = version('a/b', ['2026/fall', '2027/spring'])
  const other = version('c/d', ['2027/spring'])
  const find = (choice: string | null) => findVersion([old, current, other], parseChoice(choice))

  it('finds the version each calendar uses', () => {
    expect(find('2025/fall/a/b')).toBe(old)
    expect(find('2026/fall/a/b')).toBe(current)
    expect(find('2027/spring/a/b')).toBe(current)
    expect(find('2027/spring/c/d')).toBe(other)
  })

  it('finds nothing for an unknown, damaged or missing choice', () => {
    expect(find('2020/fall/a/b')).toBeUndefined()
    expect(find('nonsense')).toBeUndefined()
    expect(find(null)).toBeUndefined()
  })

  it('sorts terms within a year as spring, summer, fall', () => {
    const calendars = ['2026/fall', '2027/spring', '2026/spring', '2026/summer']
    expect(calendars.sort(compareCalendars)).toEqual([
      '2026/spring',
      '2026/summer',
      '2026/fall',
      '2027/spring',
    ])
  })
})

describe('groupOf', () => {
  it.each<[string, Rule]>([
    ['lower', { all: ['CMPT 120', 'CMPT 105W'] }],
    ['upper', { count: 1, of: ['CMPT 307'] }],
    ['upper', { all: ['CMPT 225', 'CMPT 307'] }],
    ['upper', { units: 45, minLevel: 300 }],
    ['lower', { units: 3 }],
    ['check', { manual: true }],
  ])('%s: %o', (group, rule) => expect(groupOf(rule)).toBe(group))
})

describe('checkProgram', () => {
  it.each(programs.map((p) => [p.name, p] as const))('has every requirement once: %s', (_, p) => {
    const groups = checkProgram(p, {}, [], realCatalog)
    const ids = groups.flatMap((g) => g.items.map((i) => i.requirement.id))
    expect(ids.sort()).toEqual(p.requirements.map((r) => r.id).sort())
    expect(groups.every((g) => g.met === 0 && g.share === 0)).toBe(true)
  })

  it('adds up what is met, partly done and marked by hand', () => {
    const p = {
      id: 'p',
      requirements: [
        { id: 'a', title: '', text: [], rule: { all: ['A 100', 'A 101'] } },
        { id: 'b', title: '', text: [], rule: { count: 1, of: ['A 102'] } },
        { id: 'c', title: '', text: [], rule: { manual: true } },
      ],
    } as unknown as Program
    const [lower, check] = checkProgram(p, { 'A 100': 'B', 'A 102': 'B' }, ['p#c'], {})
    expect(lower).toMatchObject({ id: 'lower', met: 1, share: 0.75 })
    expect(check).toMatchObject({ id: 'check', met: 1, share: 1 })
  })

  it('is never full while a course that must be included is missing', () => {
    const rule = { areas: 1, of: { x: ['A 300'], y: ['A 301'] }, mustInclude: ['A 301'] }
    const p = { id: 'p', requirements: [{ id: 'a', title: '', text: [], rule }] } as unknown as Program
    const [upper] = checkProgram(p, { 'A 300': 'B' }, [], {})
    expect(upper.met).toBe(0)
    expect(upper.share).toBeLessThan(1)
  })
})
