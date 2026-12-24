import { describe, expect, it } from 'vitest'
import { fromBackup, toBackup } from './progress.ts'
import type { Progress } from './progress.ts'

const progress: Progress = {
  grades: { 'MACM 101': 'B+' },
  otherMet: ['One W course'],
  excluded: ['CMPT 225'],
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

  it('drops invalid grades', () => {
    const text = toBackup(progress).replace('"B+"', '"Z"')
    expect(fromBackup(text).grades).toEqual({})
  })
})
