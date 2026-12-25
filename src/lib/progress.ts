import { useSyncExternalStore } from 'react'
import { GRADES } from '../types.ts'
import type { Grade, Grades } from '../types.ts'

const KEY = 'sfu-roadmap-progress'
const UNREADABLE_KEY = `${KEY}-unreadable`

export type Progress = {
  grades: Grades
  /** Non-course requirements ticked off, such as "One W course". */
  otherMet: string[]
  /** Courses left out of the suggested order, though they would be in it by default. */
  excluded: string[]
  /** Courses added to the suggested order, though the chosen program doesn't require them. */
  included: string[]
  /** Calendar and path of the chosen program, such as "2027/spring/a/b". */
  program: string | null
  /** Program requirements marked as met by hand, as "version id#requirement id". */
  metByHand: string[]
  maxPerTerm: number
}

const EMPTY: Progress = {
  grades: {},
  otherMet: [],
  excluded: [],
  included: [],
  program: null,
  metByHand: [],
  maxPerTerm: 4,
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []

/** Builds progress from untrusted data, dropping anything missing or damaged. */
function clean(saved: Record<string, unknown>): Progress {
  const grades = Object.entries(saved.grades ?? {}).filter(([, g]) => GRADES.includes(g as Grade))
  const max = saved.maxPerTerm as number
  return {
    grades: Object.fromEntries(grades) as Grades,
    otherMet: strings(saved.otherMet),
    excluded: strings(saved.excluded),
    included: strings(saved.included),
    program: typeof saved.program === 'string' ? saved.program : null,
    metByHand: strings(saved.metByHand),
    maxPerTerm: Number.isInteger(max) && max >= 1 && max <= 6 ? max : EMPTY.maxPerTerm,
  }
}

const BACKUP_APP = 'sfu-roadmap'
const BACKUP_VERSION = 1

export function toBackup(progress: Progress): string {
  const backup = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    progress,
  }
  return JSON.stringify(backup, null, 2)
}

/** Reads a backup file. Throws a message for the user if it isn't one. */
export function fromBackup(text: string): Progress {
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error("This file isn't a roadmap backup.")
  }
  if (backup?.app !== BACKUP_APP || typeof backup.progress !== 'object' || !backup.progress) {
    throw new Error("This file isn't a roadmap backup.")
  }
  if (backup.version !== BACKUP_VERSION) {
    throw new Error('This backup was made by a different version of the app.')
  }
  return clean(backup.progress)
}

type Update = Progress | ((current: Progress) => Progress)

/**
 * Progress kept in storage that other tabs may also change. It is written only when you change
 * something, and always on top of the newest saved version, so tabs don't undo each other.
 */
export function createStore(getStorage: () => Pick<Storage, 'getItem' | 'setItem'>) {
  let progress = EMPTY
  /** The saved text last read or written here. Anything else came from another tab. */
  let lastSaved: string | null = null
  const listeners = new Set<() => void>()

  /** Takes in what another tab saved, if anything. */
  function refresh() {
    try {
      const saved = getStorage().getItem(KEY)
      if (saved === lastSaved) return
      lastSaved = saved
      try {
        progress = saved === null ? EMPTY : clean(JSON.parse(saved))
      } catch {
        // Unreadable: keep a copy, since the next change replaces it.
        getStorage().setItem(UNREADABLE_KEY, saved ?? '')
      }
    } catch {
      // Storage is blocked: the app still works, but forgets on reload.
    }
  }

  function sync() {
    refresh()
    listeners.forEach((listener) => listener())
  }

  function update(next: Update) {
    refresh()
    progress = typeof next === 'function' ? next(progress) : next
    try {
      const text = JSON.stringify(progress)
      getStorage().setItem(KEY, text)
      lastSaved = text
    } catch {
      // Storage is blocked or full: the change lasts until reload.
    }
    listeners.forEach((listener) => listener())
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  refresh()
  return { get: () => progress, update, sync, subscribe }
}

const store = createStore(() => localStorage)

function subscribe(listener: () => void) {
  const unsubscribe = store.subscribe(listener)
  // Browsers send this event only when another tab changes storage.
  window.addEventListener('storage', store.sync)
  return () => {
    unsubscribe()
    window.removeEventListener('storage', store.sync)
  }
}

/** Your progress, saved in this browser and shared between tabs. */
export function useProgress() {
  return [useSyncExternalStore(subscribe, store.get), store.update] as const
}
