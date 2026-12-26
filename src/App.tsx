import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
import './App.css'
import { Backup } from './Backup.tsx'
import { CoursesView } from './CoursesView.tsx'
import { DataDates } from './DataDates.tsx'
import { EXAMPLE } from './data/example.ts'
import { programs } from './data/programs.ts'
import { closeExample, isEmpty, openExample, useAccountId, useIsExample } from './lib/progress.ts'
import { useRoadmap } from './lib/useRoadmap.ts'
import { PlanView } from './PlanView.tsx'
import { ProgramPicker } from './ProgramPicker.tsx'
import { Requirements } from './Requirements.tsx'
import { RoadmapView } from './RoadmapView.tsx'
import { ThemeButton } from './ThemeButton.tsx'

// Loaded separately, so the app doesn't wait for the sign-in library, and works without it.
const Account = lazy(() => import('./Account.tsx').catch(() => ({ default: () => <></> })))

const TABS = { roadmap: 'Roadmap', requirements: 'Requirements', plan: 'Plan', courses: 'Courses' }
type Tab = keyof typeof TABS

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
/** The open tab is kept in the address, so the Back button and bookmarks work. */
function currentTab(): Tab {
  const name = window.location.hash.slice(1)
  return Object.hasOwn(TABS, name) ? (name as Tab) : 'roadmap'
}

/** "?example" opens the example, also after a reload, so it can be shared as a link. */
const hasExampleLink = () => new URLSearchParams(window.location.search).has('example')
if (hasExampleLink()) openExample(EXAMPLE)

function startExample() {
  window.history.replaceState(null, '', `?example${window.location.hash}`)
  openExample(EXAMPLE)
}
function leaveExample() {
  window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  closeExample()
}

export default function App() {
  const roadmap = useRoadmap()
  const { program, choice, progress } = roadmap
  const tab = useSyncExternalStore(subscribe, currentTab)
  const accountId = useAccountId()
  const isExample = useIsExample()
  const [notices, setNotices] = useState<HTMLElement | null>(null)

  return (
    <div className={tab === 'roadmap' ? 'app full' : 'app'}>
      <header>
        <strong className="brand">SFU Roadmap</strong>
        <nav aria-label="Main">
          {Object.entries(TABS).map(([id, name]) => (
            <a key={id} href={`#${id}`} aria-current={id === tab ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        <div className="header-end">
          <ThemeButton />
          <button type="button" popoverTarget="account-menu">
            {accountId ? 'Account' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Always in the page, even while closed, because it also keeps the account up to date. */}
      <div id="account-menu" popover="auto">
        <Suspense fallback={<p className="note">Loading…</p>}>
          <Account notices={notices} />
        </Suspense>
        {!isExample && <Backup progress={progress} onImport={roadmap.setProgress} />}
      </div>
      {/* Questions about your account's progress, shown on every tab. */}
      <div className="notices" ref={setNotices} />

      {isExample && (
        <div className="example-bar" role="status">
          <span>This is example progress. Try anything: nothing is saved.</span>
          <button type="button" onClick={leaveExample}>
            Start my own
          </button>
        </div>
      )}

      <main key={tab}>
        {tab === 'roadmap' && (
          <RoadmapView
            roadmap={roadmap}
            onExample={!accountId && !isExample && isEmpty(progress) ? startExample : undefined}
          />
        )}
        {tab === 'requirements' && (
          <>
            <h1>Requirements</h1>
            <ProgramPicker programs={programs} choice={choice} onChange={roadmap.setProgram} />
            {program && <Requirements key={program.id} program={program} roadmap={roadmap} />}
          </>
        )}
        {tab === 'plan' && <PlanView roadmap={roadmap} />}
        {tab === 'courses' && <CoursesView roadmap={roadmap} />}
      </main>

      <footer>
        <span>
          Not affiliated with SFU · <a href="/privacy.html">Privacy</a>
        </span>
        <DataDates />
      </footer>
    </div>
  )
}
