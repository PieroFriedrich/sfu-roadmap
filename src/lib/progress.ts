import { useEffect, useState } from 'react'
import { GRADES } from '../types.ts'
import type { Grade, Grades } from '../types.ts'

const KEY = 'sfu-roadmap-progress'

export type Progress = {
  grades: Grades
  /** Non-course requirements ticked off, such as "One W course". */
  otherMet: string[]
  /** Courses left out of the suggested order. */
  excluded: string[]
  maxPerTerm: number
}

const EMPTY: Progress = { grades: {}, otherMet: [], excluded: [], maxPerTerm: 4 }

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []

/** Reads saved progress, ignoring anything missing or damaged. */
function load(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const grades = Object.entries(saved.grades ?? {}).filter(([, g]) => GRADES.includes(g as Grade))
    const max = saved.maxPerTerm
    return {
      grades: Object.fromEntries(grades) as Grades,
      otherMet: strings(saved.otherMet),
      excluded: strings(saved.excluded),
      maxPerTerm: Number.isInteger(max) && max >= 1 && max <= 6 ? max : EMPTY.maxPerTerm,
    }
  } catch {
    return EMPTY
  }
}

/** Your progress, saved in this browser. */
export function useProgress() {
  const [progress, setProgress] = useState(load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(progress))
    } catch {
      // Storage is blocked or full: the app still works, but forgets on reload.
    }
  }, [progress])
  return [progress, setProgress] as const
}
