import { describe, expect, it } from 'vitest'
import {
  browserStore,
  closeAccount,
  closeExample,
  createStore,
  fromBackup,
  openAccount,
  openExample,
  readProgress,
  updateProgress,
  toBackup,
} from './progress.ts'
import type { Progress } from './progress.ts'

const progress: Progress = {
  grades: { 'MACM 101': 'B+' },
  otherMet: ['One W course'],
  excluded: ['CMPT 225'],
  included: ['STAT 270'],
  program: '2027/spring/a/b',
  metByHand: ['2027/spring/a/b#wqb'],
  maxPerTerm: 3,
  startTerm: '2027/fall',
  summers: true,
}

describe('backup', () => {
  it('restores exactly what was exported', () => {
    expect(fromBackup(toBackup(progress))).toEqual(progress)
  })

  it.each(['not json', 'null', '[]', '{}', '{"app":"sfu-roadmap","version":1}'])(
    'rejects %s',
    (text) => {
      expect(() => fromBackup(text)).toThrow("isn't a roadmap backup")
    },
  )

  it('rejects other versions', () => {
    const text = toBackup(progress).replace('"version": 1', '"version": 2')
    expect(() => fromBackup(text)).toThrow('different version')
  })

  it('accepts backups made before programs existed', () => {
    const { grades, otherMet, excluded, maxPerTerm } = progress
    const old = { app: 'sfu-roadmap', version: 1, progress: { grades, otherMet, excluded, maxPerTerm } }
    expect(fromBackup(JSON.stringify(old))).toEqual({
      ...progress,
      included: [],
      program: null,
      metByHand: [],
      startTerm: null,
      summers: false,
    })
  })

  it('ignores a first term it cannot read', () => {
    const text = toBackup(progress).replace('2027/fall', 'next year')
    expect(fromBackup(text).startTerm).toBeNull()
  })

  it('drops invalid grades', () => {
    const text = toBackup(progress).replace('"B+"', '"Z"')
    expect(fromBackup(text).grades).toEqual({})
  })
})

describe('store', () => {
  const KEY = 'sfu-roadmap-progress'
  function fakeStorage(saved: Record<string, string> = {}) {
    const items = new Map(Object.entries(saved))
    let writes = 0
    return {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes++
        items.set(key, value)
      },
      removeItem: (key: string) => void items.delete(key),
      writes: () => writes,
    }
  }
  const setGrade = (id: string) => (p: Progress) => ({
    ...p,
    grades: { ...p.grades, [id]: 'A' as const },
  })

  it('reloads what was saved', () => {
    const storage = fakeStorage()
    createStore(() => storage).update(progress)
    expect(createStore(() => storage).get()).toEqual(progress)
  })

  it('keeps changes made in another tab', () => {
    const storage = fakeStorage()
    const a = createStore(() => storage)
    const b = createStore(() => storage)
    b.update(setGrade('CMPT 120'))
    a.update(setGrade('MACM 101'))
    expect(createStore(() => storage).get().grades).toEqual({ 'CMPT 120': 'A', 'MACM 101': 'A' })
  })

  it('shows changes from another tab without writing', () => {
    const storage = fakeStorage()
    const a = createStore(() => storage)
    let notified = 0
    a.subscribe(() => notified++)
    createStore(() => storage).update(progress)
    a.sync()
    expect(a.get()).toEqual(progress)
    expect(notified).toBe(1)
    expect(storage.writes()).toBe(1)
  })

  it('keeps a copy of unreadable data', () => {
    const storage = fakeStorage({ [KEY]: '{"grades":' })
    createStore(() => storage).update(progress)
    expect(storage.getItem(`${KEY}-unreadable`)).toBe('{"grades":')
    expect(createStore(() => storage).get()).toEqual(progress)
  })

  it('still works when storage is blocked', () => {
    const store = createStore(() => {
      throw new Error('blocked')
    })
    store.update(setGrade('CMPT 120'))
    store.update(setGrade('MACM 101'))
    expect(store.get().grades).toEqual({ 'CMPT 120': 'A', 'MACM 101': 'A' })
  })
})

describe('example', () => {
  const own = { ...progress, grades: { 'CMPT 120': 'C' } } as Progress

  it("leaves the browser's own progress alone while you change it", () => {
    browserStore.update(own)
    openExample(progress)
    expect(readProgress()).toEqual(progress)
    updateProgress((p) => ({ ...p, grades: {} }))
    expect(readProgress().grades).toEqual({})
    expect(browserStore.get()).toEqual(own)
    closeExample()
    expect(readProgress()).toEqual(own)
  })

  it('closes when an account opens, and stays closed while one is open', () => {
    openExample(progress)
    const store = openAccount('someone')
    updateProgress(own)
    expect(store.get()).toEqual(own)
    openExample(progress)
    expect(readProgress()).toEqual(own)
    closeAccount()
  })
})
