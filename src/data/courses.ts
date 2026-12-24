import type { Course } from '../types.ts'
import data from './courses.json'

// TypeScript reads JSON strings as plain `string`, so courses.test.ts checks the real shape.
export const courses = data as Course[]
