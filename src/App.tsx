import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
import './App.css'
import { Backup } from './Backup.tsx'
import { CoursesView } from './CoursesView.tsx'
import { programs } from './data/programs.ts'
import { useAccountId } from './lib/progress.ts'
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

export default function App() {
  const roadmap = useRoadmap()
  const { program, choice, progress } = roadmap
  const tab = useSyncExternalStore(subscribe, currentTab)
  const accountId = useAccountId()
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
        <Backup progress={progress} onImport={roadmap.setProgress} />
      </div>
      {/* Questions about your account's progress, shown on every tab. */}
      <div className="notices" ref={setNotices} />

      <main key={tab}>
        {tab === 'roadmap' && <RoadmapView roadmap={roadmap} />}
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
        Not affiliated with SFU · <a href="/privacy.html">Privacy</a>
      </footer>
    </div>
  )
}
