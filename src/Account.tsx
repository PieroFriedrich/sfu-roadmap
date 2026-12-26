import { useState } from 'react'
import { auth } from './lib/auth.ts'

/** Signs in and out. Loaded only after the rest of the app, because it brings the sign-in library. */
export default function Account() {
  const { data, isPending, error } = auth.useSession()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() =>
    new URLSearchParams(window.location.search).has('error') ? "Signing in wasn't completed." : '',
  )

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch {
      setMessage(failure)
    }
    setBusy(false)
  }

  const signIn = () =>
    run(
      () =>
        auth.signIn.social({
          provider: 'google',
          callbackURL: window.location.origin,
          errorCallbackURL: window.location.origin,
        }),
      "Couldn't start signing in. Please try again.",
    )

  const signOut = () => run(() => auth.signOut(), "Couldn't sign out. Please try again.")

  if (isPending) return <p className="note">Checking whether you're signed in…</p>

  return (
    <div className="account">
      {data ? (
        <div className="controls">
          <span>
            Signed in as <strong>{data.user.name || data.user.email}</strong>
          </span>
          <button type="button" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </div>
      ) : (
        <div className="controls">
          <button type="button" disabled={busy} onClick={signIn}>
            Sign in with Google
          </button>
        </div>
      )}
      <p className="note">
        {data
          ? 'This is a test of signing in. Your progress is still saved only in this browser.'
          : 'Optional. Everything works without an account.'}
      </p>
      <p role="status">
        {message || (error ? "Couldn't check whether you're signed in. The app still works." : '')}
      </p>
    </div>
  )
}
