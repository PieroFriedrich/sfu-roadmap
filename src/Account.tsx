import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SyncQuestion, SyncStatus } from './AccountSync.tsx'
import { leave, signedIn, signedOut, useSync } from './lib/account.ts'
import { auth, deleteAccount } from './lib/neon.ts'
import { useAccountId } from './lib/progress.ts'

/**
 * Signing in and out. Loaded only after the rest of the app, because it brings Neon's library.
 * Anything you shouldn't miss goes to `notices`, outside the menu this is in.
 */
export default function Account({ notices }: { notices: HTMLElement | null }) {
  const { data, isPending, error } = auth.useSession()
  const userId = data?.user.id
  const accountId = useAccountId()
  const sync = useSync()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() =>
    new URLSearchParams(window.location.search).has('error') ? "Signing in wasn't completed." : '',
  )

  useEffect(() => {
    if (userId) signedIn(userId)
    // After an error, nobody knows whether you're signed in, so everything stays as it was.
    else if (!isPending && !error) signedOut()
  }, [userId, isPending, error])

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch {
      setMessage(failure)
    }
    setBusy(false)
    // Otherwise the menu could cover the message.
    document.getElementById('account-menu')?.hidePopover()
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

  const signOut = () =>
    run(async () => {
      await sync?.sync()
      const warning = "Some changes aren't in your account yet and will be lost. Sign out anyway?"
      if (sync?.hasUnsaved() && !confirm(warning)) return
      await auth.signOut()
      leave()
    }, "Couldn't sign out. Please check your connection and try again.")

  const removeAccount = () => {
    const warning =
      'Delete your account and the progress saved in it, on every device? This cannot be undone. Export a copy first if you want to keep it.'
    if (!confirm(warning)) return
    void run(async () => {
      await deleteAccount()
      leave()
      // The account is gone, so this only clears what the browser remembers about it.
      await auth.signOut().catch(() => {})
      setMessage('Your account was deleted.')
    }, "Couldn't delete your account. Please try again.")
  }

  const notify = (content: ReactNode) =>
    notices &&
    createPortal(
      <>
        {content}
        <p role="status">{message}</p>
      </>,
      notices,
    )

  if (isPending && !accountId) return <p className="note">Checking whether you're signed in…</p>

  if (data) {
    return (
      <div className="account">
        <div className="controls">
          <span>
            Signed in as <strong>{data.user.name || data.user.email}</strong>
          </span>
          <button type="button" disabled={busy} onClick={signOut}>
            Sign out
          </button>
          <button type="button" disabled={busy} onClick={removeAccount}>
            Delete my account
          </button>
        </div>
        {sync && <SyncStatus sync={sync} />}
        {notify(sync && <SyncQuestion sync={sync} />)}
      </div>
    )
  }

  if (accountId && (isPending || error)) {
    return (
      <p className="note" role="status">
        {isPending
          ? "Checking whether you're signed in…"
          : "Can't reach your account right now. Changes are kept in this browser and saved when it's back."}
      </p>
    )
  }

  return (
    <div className="account">
      <div className="controls">
        <button type="button" disabled={busy} onClick={signIn}>
          Sign in with Google
        </button>
        {accountId && (
          <button
            type="button"
            onClick={() => {
              if (confirm("Delete the changes that aren't in your account yet?")) leave()
            }}
          >
            Discard changes
          </button>
        )}
      </div>
      {notify(
        accountId && (
          <p className="warning">
            You've been signed out, and some changes aren't in your account yet. Sign in again to
            save them.
          </p>
        ),
      )}
      {!accountId && (
        <details className="note">
          <summary>Optional: use your progress on any device</summary>
          <p>
            Everything works without an account. If you sign in, we store your name, email and
            profile picture from Google, your sign-ins (with IP address and browser type), and the
            progress you enter here. You can delete all of it at any time.{' '}
            <a href="/privacy.html">Read more about privacy</a>
          </p>
        </details>
      )}
      <p role="status">
        {error ? "Couldn't check whether you're signed in. The app still works." : ''}
      </p>
    </div>
  )
}
