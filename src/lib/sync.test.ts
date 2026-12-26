import { describe, expect, it } from 'vitest'
import { createStore, EMPTY, isEmpty, sameProgress } from './progress.ts'
import type { Progress, SafeStorage } from './progress.ts'
import { createSync } from './sync.ts'
import type { Remote } from './sync.ts'

const withGrades = (...ids: string[]): Progress => ({
  ...EMPTY,
  grades: Object.fromEntries(ids.map((id) => [id, 'A' as const])),
})
const add = (id: string) => (p: Progress) => ({ ...p, grades: { ...p.grades, [id]: 'A' as const } })

function fakeStorage(): SafeStorage & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
  }
}

/** Behaves like the database table: one row, whose version goes up with every save. */
function fakeAccount() {
  let row: { data: string; version: number } | null = null
  const account = {
    online: true,
    saves: 0,
    /** Runs just before the next save reaches the database. */
    beforeSave: null as (() => void) | null,
    loseNextReply: false,
    progress: () => (row ? (JSON.parse(row.data) as Progress) : null),
  }
  const remote: Remote = {
    async load() {
      if (!account.online) throw new Error('offline')
      if (!row) return { progress: EMPTY, version: 0, savedAt: null }
      return { progress: JSON.parse(row.data), version: row.version, savedAt: '2027-01-01' }
    },
    async save(progress, version) {
      if (!account.online) throw new Error('offline')
      const hook = account.beforeSave
      account.beforeSave = null
      hook?.()
      if ((row?.version ?? 0) !== version) return false
      account.saves++
      row = { data: JSON.stringify(progress), version: version + 1 }
      if (account.loseNextReply) {
        account.loseNextReply = false
        throw new Error('connection lost')
      }
      return row.version
    },
  }
  return { account, remote }
}

/** One browser signed in to the account. Pass the same storage for a second tab. */
function device(remote: Remote, storage = fakeStorage(), lock = (t: () => Promise<void>) => t()) {
  const browser = createStore(() => storage)
  const store = createStore(() => storage, 'me')
  const open = { value: true }
  const sync = createSync({
    key: 'me',
    store,
    browser,
    remote,
    getStorage: () => storage,
    isOpen: () => open.value,
    lock,
  })
  return { storage, browser, store, sync, open }
}

describe('sync', () => {
  it('saves changes and shows them on another device', async () => {
    const { remote } = fakeAccount()
    const laptop = device(remote)
    const phone = device(remote)
    laptop.store.update(add('CMPT 120'))
    expect(laptop.sync.hasUnsaved()).toBe(true)
    await laptop.sync.sync()
    expect(laptop.sync.get().status).toBe('saved')
    await phone.sync.sync()
    expect(phone.store.get().grades).toEqual({ 'CMPT 120': 'A' })
  })

  it('does not save when nothing changed', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    await laptop.sync.sync()
    laptop.store.update(add('CMPT 120'))
    await laptop.sync.sync()
    await laptop.sync.sync()
    expect(account.saves).toBe(1)
  })

  it('asks when two devices changed different things, and keeps both until then', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    const phone = device(remote)
    laptop.store.update(add('CMPT 120'))
    phone.store.update(add('MACM 101'))
    await laptop.sync.sync()
    await phone.sync.sync()
    expect(phone.sync.get().conflict?.progress.grades).toEqual({ 'CMPT 120': 'A' })
    expect(phone.store.get().grades).toEqual({ 'MACM 101': 'A' })
    expect(account.progress()?.grades).toEqual({ 'CMPT 120': 'A' })
  })

  it.each([
    ['device', { 'MACM 101': 'A' }],
    ['account', { 'CMPT 120': 'A' }],
  ] as const)('keeps the %s when chosen', async (keep, grades) => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    const phone = device(remote)
    laptop.store.update(add('CMPT 120'))
    phone.store.update(add('MACM 101'))
    await laptop.sync.sync()
    await phone.sync.sync()
    await phone.sync.resolve(keep)
    expect(phone.sync.get()).toMatchObject({ status: 'saved', conflict: null })
    expect(phone.store.get().grades).toEqual(grades)
    expect(account.progress()?.grades).toEqual(grades)
  })

  it('asks again if the account changes while choosing', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    const phone = device(remote)
    laptop.store.update(add('CMPT 120'))
    phone.store.update(add('MACM 101'))
    await laptop.sync.sync()
    await phone.sync.sync()
    laptop.store.update(add('CMPT 125'))
    await laptop.sync.sync()
    await phone.sync.resolve('device')
    expect(phone.sync.get().conflict?.progress.grades).toHaveProperty('CMPT 125')
    expect(account.progress()?.grades).toHaveProperty('CMPT 125')
  })

  it('notices another device saving at the last moment', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.store.update(add('CMPT 120'))
    account.beforeSave = () => void remote.save(withGrades('MACM 101'), 0)
    await laptop.sync.sync()
    expect(laptop.sync.get().conflict?.progress.grades).toEqual({ 'MACM 101': 'A' })
  })

  it('keeps changes made offline, also after a reload', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    await laptop.sync.sync()
    account.online = false
    laptop.store.update(add('CMPT 120'))
    await laptop.sync.sync()
    expect(laptop.sync.get().status).toBe('unsaved')
    const reloaded = device(remote, laptop.storage)
    expect(reloaded.sync.hasUnsaved()).toBe(true)
    account.online = true
    await reloaded.sync.sync()
    expect(account.progress()?.grades).toEqual({ 'CMPT 120': 'A' })
  })

  it('does not ask when a save worked but the reply was lost', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.store.update(add('CMPT 120'))
    account.loseNextReply = true
    await laptop.sync.sync()
    expect(laptop.sync.get().status).toBe('unsaved')
    await laptop.sync.sync()
    expect(laptop.sync.get()).toMatchObject({ status: 'saved', conflict: null })
  })

  it('saves a change made during a save', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.store.update(add('CMPT 120'))
    account.beforeSave = () => laptop.store.update(add('MACM 101'))
    await laptop.sync.sync()
    expect(laptop.sync.get().status).toBe('saved')
    expect(account.progress()?.grades).toEqual({ 'CMPT 120': 'A', 'MACM 101': 'A' })
  })

  it('does not conflict between two tabs', async () => {
    const { account, remote } = fakeAccount()
    let queue = Promise.resolve()
    const lock = (task: () => Promise<void>) => (queue = queue.then(task))
    const a = device(remote, fakeStorage(), lock)
    const b = device(remote, a.storage, lock)
    a.store.update(add('CMPT 120'))
    b.store.update(add('MACM 101'))
    await Promise.all([a.sync.sync(), b.sync.sync()])
    expect(a.sync.get().conflict).toBeNull()
    expect(b.sync.get().conflict).toBeNull()
    expect(account.progress()?.grades).toEqual({ 'CMPT 120': 'A', 'MACM 101': 'A' })
  })

  it('writes nothing after signing out in the middle of a save', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.store.update(add('CMPT 120'))
    account.beforeSave = () => {
      laptop.open.value = false
      laptop.sync.forget()
    }
    await laptop.sync.sync()
    expect([...laptop.storage.items]).toEqual([])
  })
})

describe("the browser's own progress", () => {
  it('is offered, then moved into the account', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.browser.update(withGrades('CMPT 120'))
    await laptop.sync.sync()
    expect(laptop.sync.get().offer?.grades).toEqual({ 'CMPT 120': 'A' })
    expect(account.progress()).toBeNull()
    await laptop.sync.acceptOffer()
    expect(account.progress()?.grades).toEqual({ 'CMPT 120': 'A' })
    expect(isEmpty(laptop.browser.get())).toBe(true)
  })

  it('stays in the browser until the account really has it', async () => {
    const { account, remote } = fakeAccount()
    const laptop = device(remote)
    laptop.browser.update(withGrades('CMPT 120'))
    await laptop.sync.sync()
    account.online = false
    await laptop.sync.acceptOffer()
    expect(laptop.browser.get().grades).toEqual({ 'CMPT 120': 'A' })
    account.online = true
    await laptop.sync.sync()
    expect(isEmpty(laptop.browser.get())).toBe(true)
  })

  it('is left alone when declined, and not offered again until it changes', async () => {
    const { remote } = fakeAccount()
    const laptop = device(remote)
    laptop.browser.update(withGrades('CMPT 120'))
    await laptop.sync.sync()
    laptop.sync.declineOffer()
    await laptop.sync.sync()
    expect(laptop.sync.get().offer).toBeNull()
    expect(laptop.browser.get().grades).toEqual({ 'CMPT 120': 'A' })
    laptop.browser.update(add('MACM 101'))
    await laptop.sync.sync()
    expect(laptop.sync.get().offer).not.toBeNull()
  })
})

describe('comparing progress', () => {
  it('ignores order and removed grades', () => {
    const a = { ...withGrades('CMPT 120', 'MACM 101'), included: ['x', 'y'] }
    const b = { ...withGrades('MACM 101', 'CMPT 120'), included: ['y', 'x'] }
    b.grades['CMPT 125'] = undefined
    expect(sameProgress(a, b)).toBe(true)
    expect(sameProgress(a, withGrades('CMPT 120'))).toBe(false)
  })

  it('treats only a changed number of courses as empty', () => {
    expect(isEmpty({ ...EMPTY, maxPerTerm: 2 })).toBe(true)
    expect(isEmpty({ ...EMPTY, program: '2027/spring/a/b' })).toBe(false)
  })
})
