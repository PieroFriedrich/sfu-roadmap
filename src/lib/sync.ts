import { clean, EMPTY, isEmpty, sameProgress } from './progress.ts'
import type { Progress, SafeStorage, Store } from './progress.ts'

/** Progress as the account has it. `savedAt` is null if nothing was ever saved. */
export type Saved = { progress: Progress; version: number; savedAt: string | null }

/** The account's copy. Saving returns false if another device saved first. */
export type Remote = {
  load: () => Promise<Saved>
  save: (progress: Progress, version: number) => Promise<number | false>
}

export type SyncState = {
  /** "unsaved" means the account couldn't be reached; it is tried again later. */
  status: 'loading' | 'saving' | 'saved' | 'unsaved'
  /** This device and the account both changed: the account's side, to choose between. */
  conflict: Saved | null
  /** Progress entered in this browser without an account, which could be moved into it. */
  offer: Progress | null
}

/** What the account had when this browser last matched it. */
type Base = { version: number; progress: Progress }

/** Short fingerprint of an offer that was turned down, so it isn't made again. */
function fingerprint(progress: Progress): string {
  let hash = 5381
  for (const char of JSON.stringify(progress)) hash = (hash * 33 + char.charCodeAt(0)) | 0
  return String(hash)
}

/**
 * Keeps an account's progress in this browser and in the database the same. Changes are always
 * kept in the browser first. Neither side replaces changes the other hasn't seen: that is a
 * conflict, and the user chooses.
 */
export function createSync(options: {
  key: string
  store: Store
  browser: Store
  remote: Remote
  getStorage: () => SafeStorage
  /** False once this account is no longer the one shown. */
  isOpen: () => boolean
  /** Lets one tab at a time save, so that tabs don't conflict with each other. */
  lock: (task: () => Promise<void>) => Promise<void>
}) {
  const { key, store, browser, remote, getStorage, isOpen, lock } = options
  const baseKey = `${key}-base`
  const declinedKey = `${key}-declined`
  /** Used when storage is blocked. */
  const memory = new Map<string, string>()

  function read(name: string): string | null {
    try {
      return getStorage().getItem(name)
    } catch {
      return memory.get(name) ?? null
    }
  }
  function write(name: string, value: string) {
    memory.set(name, value)
    try {
      getStorage().setItem(name, value)
    } catch {
      // Storage is blocked or full: remembered until reload.
    }
  }

  function getBase(): Base {
    try {
      const saved = JSON.parse(read(baseKey) ?? '')
      return { version: Number(saved.version), progress: clean(saved.progress) }
    } catch {
      return { version: 0, progress: EMPTY }
    }
  }
  const setBase = (progress: Progress, version: number) =>
    write(baseKey, JSON.stringify({ version, progress }))

  /** True if this browser has changes the account doesn't. */
  function hasUnsaved(): boolean {
    return !sameProgress(store.get(), getBase().progress)
  }

  let state: SyncState = { status: 'loading', conflict: null, offer: null }
  const listeners = new Set<() => void>()
  function set(next: Partial<SyncState>) {
    state = { ...state, ...next }
    listeners.forEach((listener) => listener())
  }

  /** Both sides match: see whether the browser's own progress should be offered. */
  function settled() {
    const own = browser.get()
    if (!isEmpty(own) && sameProgress(own, store.get())) browser.clear()
    const wanted = !isEmpty(browser.get()) && read(declinedKey) !== fingerprint(browser.get())
    set({ status: 'saved', conflict: null, offer: wanted ? browser.get() : null })
  }

  async function run() {
    // Each round starts again from what the account has now. More than a few means something is
    // wrong, so stop and try again later.
    for (let round = 0; round < 4; round++) {
      const saved = await remote.load()
      if (!isOpen()) return
      store.sync()
      const base = getBase()
      const mine = store.get()

      if (saved.version !== base.version) {
        const unchanged = sameProgress(mine, base.progress)
        if (!unchanged && !sameProgress(mine, saved.progress)) {
          set({ status: 'unsaved', conflict: saved, offer: null })
          return
        }
        setBase(saved.progress, saved.version)
        if (unchanged) store.update(saved.progress)
        settled()
        return
      }
      if (!hasUnsaved()) {
        settled()
        return
      }
      set({ status: 'saving', conflict: null })
      const version = await remote.save(mine, saved.version)
      if (!isOpen()) return
      if (version !== false) {
        setBase(mine, version)
        store.sync()
        if (!hasUnsaved()) {
          settled()
          return
        }
      }
    }
    throw new Error('Could not settle')
  }

  /** Brings both sides together. Never throws: the state says how it went. */
  async function sync() {
    try {
      await lock(async () => {
        if (isOpen()) await run()
      })
    } catch {
      if (isOpen()) set({ status: 'unsaved' })
    }
  }

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sync,
    hasUnsaved,
    /** Call after the progress changes. Returns whether there is something to save. */
    changed(): boolean {
      if (!hasUnsaved()) return false
      if (!state.conflict) set({ status: 'saving' })
      return true
    },
    /** Settles a conflict by keeping one side. */
    async resolve(keep: 'device' | 'account') {
      const saved = state.conflict
      if (!saved) return
      setBase(saved.progress, saved.version)
      if (keep === 'account') store.update(saved.progress)
      set({ conflict: null })
      await sync()
    },
    /** Moves the browser's own progress into the account, replacing what is there. */
    async acceptOffer() {
      if (!state.offer) return
      store.update(state.offer)
      set({ offer: null, status: 'saving' })
      await sync()
    },
    /** Leaves the browser's own progress where it is, and doesn't ask again. */
    declineOffer() {
      if (state.offer) write(declinedKey, fingerprint(state.offer))
      set({ offer: null })
    },
    /** Removes the account's progress from this browser. */
    forget() {
      store.clear()
      memory.clear()
      try {
        getStorage().removeItem(baseKey)
      } catch {
        // Storage is blocked: nothing was kept.
      }
    },
  }
}

export type Sync = ReturnType<typeof createSync>
