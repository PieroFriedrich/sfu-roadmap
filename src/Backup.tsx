import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { fromBackup, toBackup } from './lib/progress.ts'
import type { Progress } from './lib/progress.ts'

/** Saves progress to a file, and restores it from one. */
export function Backup(props: { progress: Progress; onImport: (progress: Progress) => void }) {
  const [message, setMessage] = useState('')

  function exportFile() {
    const url = URL.createObjectURL(
      new Blob([toBackup(props.progress)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `sfu-roadmap-${new Date().toLocaleDateString('en-CA')}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('')
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    try {
      const progress = fromBackup(await file.text())
      if (confirm('Replace your current progress with this backup?')) {
        props.onImport(progress)
        setMessage('Backup imported.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read this file.')
    }
    input.value = '' // so the same file can be chosen again
  }

  return (
    <section>
      <h2>Backup</h2>
      <p>Your progress is saved only in this browser. Export a copy to keep it safe.</p>
      <div className="controls">
        <button type="button" onClick={exportFile}>
          Export
        </button>
        <label className="check">
          Import
          <input type="file" accept=".json,application/json" onChange={importFile} />
        </label>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
