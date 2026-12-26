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

/** Units that must be finished in earlier terms, from courses that pass every filter given. */
export type UnitsRequirement = {
  units: number
  minLevel?: number
  subjects?: string[]
  /** Saved when you say you have them. Progress refers to it, so don't change it. */
  tick: string
}

/** A requirement is a course, units, something the app can't check, or a group of requirements. */
export type Prereq =
  | CourseRequirement
  | UnitsRequirement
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

/** Completed: passed. Available: its prerequisites are met. */
export type Status = 'completed' | 'available' | 'locked'

/** Always shown with a status color, so nobody has to tell colors apart. */
export const STATUS_NAMES: Record<Status, string> = {
  completed: '✓ Completed',
  available: 'Available',
  locked: 'Locked',
}

/** Grades earned so far, by course ID. */
export type Grades = Partial<Record<string, Grade>>

/** What a program asks for. Courses are IDs; level is the first digit of the course number × 100. */
export type Rule =
  /** Every course. */
  | { all: string[] }
  /** At least this many of the courses. */
  | { count: number; of: string[] }
  /** At least this many units, from courses that pass every filter given. */
  | {
      units: number
      minLevel?: number
      subjects?: string[]
      of?: string[]
      exclude?: string[]
    }
  /** Courses from at least this many different areas. */
  | { areas: number; of: Record<string, string[]>; mustInclude?: string[] }
  /** Any one of these rules. */
  | { either: Rule[] }
  /** Something the app can't check, which the user ticks off. */
  | { manual: true }

export type Requirement = {
  /** Unique within its program. Saved progress refers to it, so don't change it. */
  id: string
  title: string
  /** The lines of the program's `text` this comes from, copied exactly. */
  text: string[]
  rule: Rule
}

/** One version of a program, shared by every calendar in which SFU's text is the same. */
export type Program = {
  /** The first calendar fetched and the path. Saved progress refers to it, so don't change it. */
  id: string
  /** The end of the page's address, such as "software-systems/major/bachelor-of-science". */
  path: string
  name: string
  /** Calendars this version covers, oldest first, such as "2027/spring". */
  calendars: string[]
  /** SFU's wording, copied exactly by scripts/fetch-program.mjs. */
  text: string[]
  /** What this translation covers or leaves out. */
  note?: string
  /** `text` as data. */
  requirements: Requirement[]
}

/** Title and units by course ID. Units are null when they vary. */
export type Catalog = Partial<Record<string, { title: string; units: number | null }>>

/** Terms each course was listed in, copied by scripts/fetch-offerings.mjs. */
export type Offerings = {
  source: string
  fetchedAt: string
  /** Every term SFU's lists covered, oldest first, such as "2027/spring". */
  terms: string[]
  courses: Partial<Record<string, string[]>>
}
