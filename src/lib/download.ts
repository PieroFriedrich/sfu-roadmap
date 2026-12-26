import { toBackup } from './progress.ts'
import type { Progress } from './progress.ts'

/** Saves progress as a backup file on this device. */
export function downloadBackup(progress: Progress) {
  const url = URL.createObjectURL(new Blob([toBackup(progress)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `sfu-roadmap-${new Date().toLocaleDateString('en-CA')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
