import { describe, expect, it } from 'vitest'
import { courses } from '../data/courses.ts'
import { hasEnded } from '../data/offerings.ts'
import { programs } from '../data/programs.ts'
import type { Course, Grades, Prereq } from '../types.ts'
import { buildGraph, coursesToShow, inSteps, needsMoreThanCourses, simplify } from './graph.ts'
import { requirementKey, requiredCourses } from './programs.ts'

const program = programs.find((p) => p.path.startsWith('computing-science/major/'))!

function show(options: { grades?: Grades; plan?: string[]; metByHand?: string[] } = {}) {
  const { grades = {}, plan = [], metByHand = [] } = options
  const required = requiredCourses(program, metByHand)
  const isPlanned = (id: string) => plan.includes(id) || required.has(id)
  return coursesToShow(courses, { program, grades, metByHand, isPlanned, hasEnded })
}
const idsOf = (list: Course[]) => list.map((c) => c.id)
const arrowsTo = (id: string, list: Course[]) =>
  Object.fromEntries(
    buildGraph(list)
      .arrows.filter((a) => a.to === id)
      .map((a) => [a.from, a.required]),
  )

describe('coursesToShow', () => {
  it('shows lower-division and picked courses without a program', () => {
    const isPlanned = (id: string) => id === 'CMPT 431'
    const shown = coursesToShow(courses, {
      program: undefined, grades: { 'CMPT 371': 'B' }, metByHand: [], isPlanned, hasEnded,
    })
    expect(idsOf(shown)).toEqual(expect.arrayContaining(['CMPT 120', 'CMPT 371', 'CMPT 431']))
    expect(idsOf(shown), 'no longer listed by SFU').not.toContain('MSE 110')
    expect(idsOf(shown)).not.toContain('CMPT 307')
  })

  it('shows electives only when picked', () => {
    expect(idsOf(show())).not.toContain('CMPT 371')
    expect(idsOf(show({ plan: ['CMPT 371'] }))).toContain('CMPT 371')
    expect(idsOf(show({ plan: ['CMPT 371'] }))).not.toContain('CMPT 471')
  })

  it("leaves out courses the program doesn't use, unless planned or graded", () => {
    expect(idsOf(show())).not.toContain('CMPT 130')
    expect(idsOf(show({ plan: ['CMPT 130'] }))).toContain('CMPT 130')
    expect(idsOf(show({ grades: { 'CMPT 130': 'F' } }))).toContain('CMPT 130')
  })

  it('shows both options until one is picked', () => {
    expect(idsOf(show())).toEqual(expect.arrayContaining(['MATH 150', 'MATH 151']))
    for (const picked of [show({ plan: ['MATH 151'] }), show({ grades: { 'MATH 151': 'B' } })]) {
      expect(idsOf(picked)).toContain('MATH 151')
      expect(idsOf(picked)).not.toContain('MATH 150')
    }
  })

  it('leaves out requirements marked as met', () => {
    const metByHand = [requirementKey(program, 'calculus-2')]
    expect(idsOf(show({ metByHand }))).not.toContain('MATH 152')
  })
})

describe('buildGraph', () => {
  it('hides options outside the program, so what is left is required', () => {
    expect(arrowsTo('CMPT 225', show())).toEqual({ 'MACM 101': true, 'CMPT 125': true })
  })

  it('marks options as not required until one is picked', () => {
    expect(arrowsTo('MATH 152', show())).toEqual({ 'MATH 150': false, 'MATH 151': false })
    expect(arrowsTo('MATH 152', show({ plan: ['MATH 151'] }))).toEqual({ 'MATH 151': true })
  })

  it('keeps a course optional when something other than a course can replace it', () => {
    expect(arrowsTo('MACM 101', show({ plan: ['MATH 151'] }))).toEqual({ 'MATH 151': false })
  })

  const course = (id: string, prereq: Prereq | null = null): Course => ({
    id, title: id, units: 3, prereqText: '', prereq, source: '',
  })
  const needs = (id: string): Prereq => ({ course: id, minGrade: null })

  it('drops an option when part of it is not shown', () => {
    const prereq = { any: [{ all: [needs('A 1'), needs('X 1')] }, needs('B 1')] }
    expect(arrowsTo('C 1', [course('A 1'), course('B 1'), course('C 1', prereq)])).toEqual({
      'B 1': true,
    })
  })

  it('draws one arrow for a course that is both required and an option', () => {
    const prereq = { all: [needs('A 1'), { any: [needs('A 1'), needs('B 1')] }] }
    expect(arrowsTo('C 1', [course('A 1'), course('B 1'), course('C 1', prereq)])).toEqual({
      'A 1': true,
      'B 1': false,
    })
  })
})

describe('simplify', () => {
  const arrow = (from: string, to: string) => ({ from, to, required: true })

  it('leaves out an arrow when others already lead there', () => {
    const [ab, bc, ac] = [arrow('A', 'B'), arrow('B', 'C'), arrow('A', 'C')]
    expect(simplify([ac, ab, bc])).toEqual([ab, bc])
  })

  it('keeps separate ways to the same course', () => {
    const arrows = [arrow('A', 'C'), arrow('B', 'C')]
    expect(simplify(arrows)).toEqual(arrows)
  })

  it('keeps a way around when courses lead to each other', () => {
    const kept = simplify([arrow('A', 'B'), arrow('B', 'A'), arrow('A', 'C'), arrow('B', 'C')])
    expect(kept.some((a) => a.to === 'C')).toBe(true)
  })

  it('connects every course of each program to the same courses as before', () => {
    const reach = (arrows: { from: string; to: string }[], id: string) => {
      const found = new Set([id])
      for (const x of found) for (const a of arrows) if (a.from === x) found.add(a.to)
      return [...found].sort()
    }
    for (const p of programs) {
      const required = requiredCourses(p, [])
      const shown = coursesToShow(courses, {
        program: p, grades: {}, metByHand: [], isPlanned: (id) => required.has(id), hasEnded,
      })
      const { arrows } = buildGraph(shown)
      const kept = simplify(arrows)
      expect(kept.length).toBeLessThan(arrows.length)
      for (const { id } of shown) expect(reach(kept, id)).toEqual(reach(arrows, id))
    }
  })
})

describe('inSteps', () => {
  it('puts every course once, after all that leads to it', () => {
    for (const p of [undefined, ...programs]) {
      const required = p && requiredCourses(p, [])
      const isPlanned = (id: string) => required?.has(id) ?? false
      const shown = coursesToShow(courses, { program: p, grades: {}, metByHand: [], isPlanned, hasEnded })
      const graph = buildGraph(shown)
      const { steps, alone } = inSteps(graph)
      expect(idsOf([...steps.flat(), ...alone]).sort()).toEqual(idsOf(shown).sort())
      const stepOf = (id: string) => steps.findIndex((s) => idsOf(s).includes(id))
      for (const a of graph.arrows) expect(stepOf(a.from)).toBeLessThan(stepOf(a.to))
    }
  })

  it('still finishes when courses lead to each other', () => {
    const [a, b] = ['A 1', 'B 1'].map((id) => ({ id }) as Course)
    const arrows = [
      { from: 'A 1', to: 'B 1', required: true },
      { from: 'B 1', to: 'A 1', required: true },
    ]
    expect(inSteps({ courses: [a, b], arrows }).steps.flat()).toHaveLength(2)
  })
})

describe('needsMoreThanCourses', () => {
  const c = { prereq: { all: [{ other: 'x' }, { units: 3, tick: 'y' }] } } as Course
  const needsMore = (grades: Grades, ticked: string[]) =>
    needsMoreThanCourses(c, grades, new Set(ticked), () => 3)

  it('is true until everything is ticked off or counted', () => {
    expect(needsMore({}, ['x'])).toBe(true)
    expect(needsMore({ 'A 1': 'B' }, [])).toBe(true)
    expect(needsMore({ 'A 1': 'B' }, ['x'])).toBe(false)
    expect(needsMore({}, ['x', 'y'])).toBe(false)
  })
})
