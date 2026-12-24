/** SFU letter grades, best to worst. */
export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'F'] as const

export type Grade = (typeof GRADES)[number]

/** One course that must be passed. `minGrade` is null when SFU states no grade. */
export type CourseRequirement = {
  course: string
  minGrade: Grade | null
  /** True when SFU lets you take the course in the same term. */
  concurrent?: true
}

/** A requirement is a course, something that isn't a course, or a group of requirements. */
export type Prereq =
  | CourseRequirement
  | { other: string }
  | { all: Prereq[] }
  | { any: Prereq[] }

export type Course = {
  id: string
  title: string
  units: number
  /** SFU's wording, copied exactly by scripts/fetch-course.mjs. */
  prereqText: string
  /** `prereqText` as data, or null when nothing is required. */
  prereq: Prereq | null
  /** The outline it came from: year/term/dept/number/section. */
  source: string
}

/** Grades earned so far, by course ID. */
export type Grades = Partial<Record<string, Grade>>
