import { useSyncExternalStore } from 'react'
import { programs } from './data/programs.ts'
import { downloadBackup } from './lib/download.ts'
import { findVersion, parseChoice } from './lib/programs.ts'
import { isEmpty, useProgress } from './lib/progress.ts'
import type { Progress } from './lib/progress.ts'
import type { Sync } from './lib/sync.ts'

const STATUS = {
  loading: 'Getting your progress…',
  saving: 'Saving…',
  saved: 'Saved to your account.',
  unsaved:
    "Can't reach your account right now. Changes are kept in this browser and saved when it's back.",
}

function summary(progress: Progress): string {
  const grades = Object.values(progress.grades).filter(Boolean).length
  const program = findVersion(programs, parseChoice(progress.program))
  return `${grades} ${grades === 1 ? 'grade' : 'grades'}, ${program?.name ?? 'no program chosen'}`
}

/** One side of a choice between two versions of your progress. */
function Option(props: {
  title: string
  progress: Progress
  detail?: string
  action: string
  onChoose: () => void
}) {
  return (
    <li>
      <strong>{props.title}</strong>
      <span className="note">
        {summary(props.progress)}
        {props.detail}
      </span>
      <div className="controls">
        <button type="button" onClick={props.onChoose}>
          {props.action}
        </button>
        <button type="button" onClick={() => downloadBackup(props.progress)}>
          Download a copy
        </button>
      </div>
    </li>
  )
}

/** Whether progress is saved to the account. */
export function SyncStatus({ sync }: { sync: Sync }) {
  const { status } = useSyncExternalStore(sync.subscribe, sync.get)
  return (
    <p className="note" role="status">
      {STATUS[status]}
    </p>
  )
}

/** Asks which progress to keep, when only you can decide. */
export function SyncQuestion({ sync }: { sync: Sync }) {
  const { conflict, offer } = useSyncExternalStore(sync.subscribe, sync.get)
  const [progress] = useProgress()

  if (conflict) {
    const saved = conflict.savedAt && new Date(conflict.savedAt).toLocaleString()
    return (
      <div className="choice" role="alert">
        <p>
          <strong>Your progress was also changed on another device.</strong> Which one do you want to
          keep? The other one will be replaced, so download a copy first if you might need it.
        </p>
        <ul>
          <Option
            title="This device"
            progress={progress}
            action="Keep this device's"
            onChoose={() => void sync.resolve('device')}
          />
          <Option
            title="Your account"
            progress={conflict.progress}
            detail={saved ? `, saved ${saved}` : ''}
            action="Keep the account's"
            onChoose={() => void sync.resolve('account')}
          />
        </ul>
      </div>
    )
  }

  if (offer && isEmpty(progress)) {
    return (
      <div className="choice" role="alert">
        <p>
          <strong>This browser has progress from before you signed in</strong> ({summary(offer)}).
          Move it into your account?
        </p>
        <div className="controls">
          <button type="button" onClick={() => void sync.acceptOffer()}>
            Move it to my account
          </button>
          <button type="button" onClick={sync.declineOffer}>
            Start empty
          </button>
        </div>
        <p className="note">
          If you start empty, it stays in this browser and comes back when you sign out.
        </p>
      </div>
    )
  }

  if (offer) {
    return (
      <div className="choice" role="alert">
        <p>
          <strong>This browser has different progress from before you signed in.</strong> Which one do
          you want in your account?
        </p>
        <ul>
          <Option
            title="Your account"
            progress={progress}
            detail=". The browser's stays here and comes back when you sign out."
            action="Keep the account's"
            onChoose={sync.declineOffer}
          />
          <Option
            title="This browser"
            progress={offer}
            detail=". It replaces what's in your account."
            action="Use this browser's"
            onChoose={() => void sync.acceptOffer()}
          />
        </ul>
      </div>
    )
  }

  return null
}
