import { useSyncExternalStore } from 'react'
import { GRADES } from '../types.ts'
import type { Grade, Grades } from '../types.ts'

const KEY = 'sfu-roadmap-progress'
/** Holds the id of the account whose progress this browser is showing, if any. */
const ACCOUNT_KEY = `${KEY}-account`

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
  /** First term of the plan, such as "2027/fall", or null for the next one. */
  startTerm: string | null
  /** Whether to plan courses in summer terms. */
  summers: boolean
}

export const EMPTY: Progress = {
  grades: {},
  otherMet: [],
  excluded: [],
  included: [],
  program: null,
  metByHand: [],
  maxPerTerm: 4,
  startTerm: null,
  summers: false,
}

const TERM = /^\d{4}\/(spring|summer|fall)$/

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []

/** Builds progress from untrusted data, dropping anything missing or damaged. */
export function clean(saved: Record<string, unknown>): Progress {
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
    startTerm: TERM.test(saved.startTerm as string) ? (saved.startTerm as string) : null,
    summers: saved.summers === true,
  }
}

/** The same text for the same progress, whatever order things were added in. */
function canonical({ grades, ...rest }: Progress): string {
  const sorted = Object.entries(rest).map(([k, v]) => [k, Array.isArray(v) ? [...v].sort() : v])
  const earned = Object.entries(grades).filter(([, g]) => g !== undefined)
  return JSON.stringify([sorted.sort(), earned.sort()])
}

export const sameProgress = (a: Progress, b: Progress) => canonical(a) === canonical(b)

/** True if nothing worth keeping was entered. Settings of the plan don't count. */
export function isEmpty(p: Progress): boolean {
  const { maxPerTerm, startTerm, summers } = p
  return sameProgress(p, { ...EMPTY, maxPerTerm, startTerm, summers })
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

export type SafeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Store = ReturnType<typeof createStore>

/**
 * Progress kept in storage that other tabs may also change. It is written only when you change
 * something, and always on top of the newest saved version, so tabs don't undo each other.
 */
export function createStore(getStorage: () => SafeStorage, key = KEY) {
  let progress = EMPTY
  /** The saved text last read or written here. Anything else came from another tab. */
  let lastSaved: string | null = null
  const listeners = new Set<() => void>()

  /** Takes in what another tab saved, if anything. */
  function refresh() {
    try {
      const saved = getStorage().getItem(key)
      if (saved === lastSaved) return
      lastSaved = saved
      try {
        progress = saved === null ? EMPTY : clean(JSON.parse(saved))
      } catch {
        // Unreadable: keep a copy, since the next change replaces it.
        getStorage().setItem(`${key}-unreadable`, saved ?? '')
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
      getStorage().setItem(key, text)
      lastSaved = text
    } catch {
      // Storage is blocked or full: the change lasts until reload.
    }
    listeners.forEach((listener) => listener())
  }

  /** Forgets the progress, here and in storage. */
  function clear() {
    progress = EMPTY
    lastSaved = null
    try {
      getStorage().removeItem(key)
      getStorage().removeItem(`${key}-unreadable`)
    } catch {
      // Storage is blocked: there was nothing to remove.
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
  return { get: () => progress, update, sync, clear, subscribe }
}

/** Progress for using the app without an account. It is never mixed with an account's. */
export const browserStore = createStore(() => localStorage)

/** Where one account's progress is kept in this browser while it is signed in. */
export const accountKey = (id: string) => `${KEY}-${id}`

let account: { id: string; store: Store } | null = null
/** Example progress being tried out. Kept only in memory, and never open along with an account. */
let example: Store | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())
browserStore.subscribe(notify)

function show(id: string | null) {
  if (id === (account?.id ?? null)) return
  if (id !== null) example = null
  account = id === null ? null : { id, store: createStore(() => localStorage, accountKey(id)) }
  account?.store.subscribe(notify)
  notify()
}

function rememberedAccount(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_KEY)
  } catch {
    return null
  }
}

/** Shows this account's progress instead of the browser's own, also after a reload. */
export function openAccount(id: string): Store {
  try {
    localStorage.setItem(ACCOUNT_KEY, id)
  } catch {
    // Storage is blocked: the account is fetched again after a reload.
  }
  show(id)
  return account!.store
}

/** Goes back to the browser's own progress. */
export function closeAccount() {
  try {
    localStorage.removeItem(ACCOUNT_KEY)
  } catch {
    // Storage is blocked: nothing was remembered.
  }
  show(null)
}

/** Shows example progress instead of the browser's own, which stays as it is. */
export function openExample(progress: Progress) {
  if (account) return
  const memory = new Map<string, string>()
  example = createStore(() => ({
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
    removeItem: (key) => void memory.delete(key),
  }))
  example.update(progress)
  example.subscribe(notify)
  notify()
}

export function closeExample() {
  example = null
  notify()
}

const isExampleOpen = () => example !== null

export const openAccountId = () => account?.id ?? null

// Shown before the sign-in check finishes, so it also works offline.
show(rememberedAccount())

const current = () => example ?? account?.store ?? browserStore
/** The progress shown now, and how to change it. Components use useProgress instead. */
export const readProgress = () => current().get()
export const updateProgress = (next: Update) => current().update(next)

function onStorage() {
  // Another tab may have signed in or out, as well as changed progress.
  show(rememberedAccount())
  browserStore.sync()
  account?.store.sync()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Browsers send this event only when another tab changes storage.
  if (listeners.size === 1) window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

/** Your progress: the account's when signed in, otherwise this browser's own or an example. */
export function useProgress() {
  return [useSyncExternalStore(subscribe, readProgress), updateProgress] as const
}

/** Whether example progress is shown. */
export function useIsExample() {
  return useSyncExternalStore(subscribe, isExampleOpen)
}

/** The account whose progress is shown, or null for the browser's own. */
export function useAccountId() {
  return useSyncExternalStore(subscribe, openAccountId)
}
