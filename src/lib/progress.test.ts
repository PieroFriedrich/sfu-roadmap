import { describe, expect, it } from 'vitest'
import { fromBackup, toBackup } from './progress.ts'
import type { Progress } from './progress.ts'

const progress: Progress = {
  grades: { 'MACM 101': 'B+' },
  otherMet: ['One W course'],
  excluded: ['CMPT 225'],
  included: ['STAT 270'],
  program: '2027/spring/a/b',
  metByHand: ['2027/spring/a/b#wqb'],
  maxPerTerm: 3,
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
    })
  })

  it('drops invalid grades', () => {
    const text = toBackup(progress).replace('"B+"', '"Z"')
    expect(fromBackup(text).grades).toEqual({})
  })
})
