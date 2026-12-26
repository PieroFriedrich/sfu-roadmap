import { useSyncExternalStore } from 'react'
import { progressOf } from './neon.ts'
import { accountKey, browserStore, closeAccount, openAccount, openAccountId } from './progress.ts'
import { createSync } from './sync.ts'
import type { Sync } from './sync.ts'

const SAVE_DELAY = 800
const RETRY_DELAY = 20_000

/** The account being kept in sync. `stop` ends that, but keeps what is in the browser. */
let active: { id: string; sync: Sync; stop: () => void } | null = null
const listeners = new Set<() => void>()
function setActive(next: typeof active) {
  active = next
  listeners.forEach((listener) => listener())
}

function lock(task: () => Promise<void>): Promise<void> {
  // Missing only in very old browsers, where two open tabs may ask which progress to keep.
  return navigator.locks ? navigator.locks.request('sfu-roadmap-sync', task) : task()
}

function start(id: string) {
  const store = openAccount(id)
  const sync = createSync({
    key: accountKey(id),
    store,
    browser: browserStore,
    remote: progressOf(id),
    getStorage: () => localStorage,
    isOpen: () => openAccountId() === id,
    lock,
  })

  let timer: number | undefined
  function schedule(delay: number) {
    window.clearTimeout(timer)
    timer = window.setTimeout(run, delay)
  }
  async function run() {
    window.clearTimeout(timer)
    await sync.sync()
    if (sync.get().status === 'unsaved' && !sync.get().conflict) schedule(RETRY_DELAY)
  }
  const unsubscribe = store.subscribe(() => {
    if (sync.changed()) schedule(SAVE_DELAY)
  })
  // Fetches what other devices saved when you come back, and saves right away when you leave.
  document.addEventListener('visibilitychange', run)
  window.addEventListener('online', run)
  void run()

  function stop() {
    window.clearTimeout(timer)
    unsubscribe()
    document.removeEventListener('visibilitychange', run)
    window.removeEventListener('online', run)
  }
  return { id, sync, stop }
}

/** Call when the sign-in check says who is signed in. */
export function signedIn(id: string) {
  if (active?.id === id && openAccountId() === id) return
  if (openAccountId() !== id) signedOut()
  active?.stop()
  setActive(start(id))
}

/**
 * Call when the sign-in check says nobody is. Changes the account doesn't have yet stay in the
 * browser, because signing in again can still save them.
 */
export function signedOut() {
  const id = openAccountId()
  active?.stop()
  if (id === null) {
    setActive(null)
    return
  }
  const { sync, stop } = active?.id === id ? active : start(id)
  stop()
  if (!sync.hasUnsaved()) leave()
}

/** Removes the account's progress from this browser and goes back to the browser's own. */
export function leave() {
  const id = openAccountId()
  if (id !== null) {
    const { sync, stop } = active?.id === id ? active : start(id)
    stop()
    closeAccount()
    sync.forget()
  }
  setActive(null)
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSync(): Sync | null {
  return useSyncExternalStore(subscribe, () => active?.sync ?? null)
}
