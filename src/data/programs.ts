import type { Catalog, Program } from '../types.ts'
import catalogData from './catalog.json'
import { courses } from './courses.ts'
import data from './programs.json'

// As with courses.ts, programs.test.ts checks the real shape.
export const programs = data as unknown as Program[]

/** Every known course: those in programs, plus those in courses.json. */
export const catalog: Catalog = {
  ...catalogData,
  ...Object.fromEntries(courses.map((c) => [c.id, { title: c.title, units: c.units }])),
}

/** How many units a course is worth, or 0 when unknown. */
export const unitsOf = (id: string) => catalog[id]?.units ?? 0
