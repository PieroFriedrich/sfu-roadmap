import { courses } from '../data/courses.ts'
import { hasEnded } from '../data/offerings.ts'
import { catalog, programs, unitsOf } from '../data/programs.ts'
import type { Course, Grade, Status } from '../types.ts'
import { isUnlocked, meetsGrade } from './prereqs.ts'
import type { ProgramChoice } from './programs.ts'
import { checkProgram, findVersion, isLowerDivision, parseChoice, requiredCourses } from './programs.ts'
import { useProgress } from './progress.ts'

export type Roadmap = ReturnType<typeof useRoadmap>

/** Your progress, what follows from it, and ways to change it. Shared by every tab. */
export function useRoadmap() {
  const [progress, setProgress] = useProgress()
  const { grades, excluded, included } = progress
  const choice = parseChoice(progress.program)
  const program = findVersion(programs, choice)
  const required = program && requiredCourses(program, progress.metByHand)
  const otherMet: ReadonlySet<string> = new Set(progress.otherMet)

  function statusOf(course: Course): Status {
    if (meetsGrade(grades[course.id], null)) return 'completed'
    if (hasEnded(course.id)) return 'locked'
    return isUnlocked(course, grades, otherMet, unitsOf) ? 'available' : 'locked'
  }

  function setGrade(id: string, grade: Grade | undefined) {
    setProgress((p) => ({ ...p, grades: { ...p.grades, [id]: grade } }))
  }

  function toggle(list: 'otherMet' | 'metByHand', item: string) {
    setProgress((p) => ({
      ...p,
      [list]: p[list].includes(item) ? p[list].filter((x) => x !== item) : [...p[list], item],
    }))
  }

  /** Without a program, lower-division courses SFU still lists are planned unless you leave them out. */
  function isPlanned(id: string): boolean {
    if (included.includes(id)) return true
    return !excluded.includes(id) && (required?.has(id) ?? (isLowerDivision(id) && !hasEnded(id)))
  }

  function togglePlanned(id: string) {
    const add = !isPlanned(id)
    setProgress((p) => {
      const others = (list: string[]) => list.filter((x) => x !== id)
      return {
        ...p,
        included: add ? [...others(p.included), id] : others(p.included),
        excluded: add ? others(p.excluded) : [...others(p.excluded), id],
      }
    })
  }

  function setProgram(chosen: ProgramChoice | null) {
    setProgress((p) => ({ ...p, program: chosen && `${chosen.calendar}/${chosen.path}` }))
  }

  return {
    courses,
    progress,
    setProgress,
    grades,
    otherMet,
    program,
    choice: program && choice,
    required,
    /** Where you stand on the program's requirements. */
    groups: program && checkProgram(program, grades, progress.metByHand, catalog),
    statusOf,
    setGrade,
    toggleOther: (item: string) => toggle('otherMet', item),
    toggleMet: (key: string) => toggle('metByHand', key),
    isPlanned,
    togglePlanned,
    setProgram,
  }
}
