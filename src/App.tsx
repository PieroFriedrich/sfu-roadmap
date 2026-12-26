import { lazy, Suspense, useState } from 'react'
import './App.css'
import { Backup } from './Backup.tsx'
import { CourseCard } from './CourseCard.tsx'
import { courses } from './data/courses.ts'
import { programs } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { buildGraph, coursesToShow, unmetOthers } from './lib/graph.ts'
import {
  describeMissing,
  isUnlocked,
  listRequirements,
  meetsGrade,
  planTerms,
} from './lib/prereqs.ts'
import { findVersion, isLowerDivision, parseChoice, requiredCourses } from './lib/programs.ts'
import { useProgress } from './lib/progress.ts'
import { ProgramPicker } from './ProgramPicker.tsx'
import { Requirements } from './Requirements.tsx'
import type { Course, Grade, Status } from './types.ts'

// Loaded only when shown, because it brings the graph libraries with it.
const CourseGraph = lazy(() => import('./CourseGraph.tsx'))
// Loaded separately, so the app doesn't wait for the sign-in library, and works without it.
const Account = lazy(() => import('./Account.tsx').catch(() => ({ default: () => <></> })))

const SECTIONS: { status: Status; title: string; empty: string }[] = [
  { status: 'available', title: 'Available', empty: 'Nothing is available yet.' },
  { status: 'locked', title: 'Locked', empty: 'Nothing is locked.' },
  { status: 'completed', title: 'Completed', empty: 'Enter a grade to complete a course.' },
]

const listed = new Set(courses.map((c) => c.id))
const requirements = courses.map((c) => listRequirements(c.prereq))
const others = [...new Set(requirements.flatMap((r) => r.others))]
/** Courses that count as prerequisites but aren't in courses.json. */
const unlisted = [...new Set(requirements.flatMap((r) => r.courses))]
  .filter((id) => !listed.has(id))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

export default function App() {
  const [progress, setProgress] = useProgress()
  const { grades, excluded, included, maxPerTerm } = progress
  const choice = parseChoice(progress.program)
  const program = findVersion(programs, choice)
  const required = program && requiredCourses(program, progress.metByHand)
  const otherMet = new Set(progress.otherMet)

  function statusOf(course: Course): Status {
    if (meetsGrade(grades[course.id], null)) return 'completed'
    return isUnlocked(course, grades, otherMet) ? 'available' : 'locked'
  }

  function setGrade(id: string, grade: Grade | undefined) {
    setProgress((p) => ({ ...p, grades: { ...p.grades, [id]: grade } }))
  }

  function toggle(list: 'otherMet' | 'metByHand', item: string) {
    setProgress((p) => ({
      ...p,
      [list]: p[list].includes(item) ? p[list].filter((x) => x !== item) : [...p[list], item],
    }))
  }

  /** Without a program, lower-division courses are planned unless you leave them out. */
  function isPlanned(id: string): boolean {
    if (included.includes(id)) return true
    return !excluded.includes(id) && (required?.has(id) ?? isLowerDivision(id))
  }

  function togglePlanned(id: string) {
    const add = !isPlanned(id)
    setProgress((p) => {
      const others = (list: string[]) => list.filter((x) => x !== id)
      return {
        ...p,
        included: add ? [...others(p.included), id] : others(p.included),
        excluded: add ? others(p.excluded) : [...others(p.excluded), id],
      }
    })
  }

  const planned = courses.filter((c) => statusOf(c) !== 'completed' && isPlanned(c.id))
  const notAdded = [...(required ?? [])].filter(
    (id) => !listed.has(id) && !meetsGrade(grades[id], null),
  )
  const plan = planTerms(planned, grades, otherMet, maxPerTerm)
  const ready = new Set(plan.terms.flat())

  const [view, setView] = useState<'graph' | 'list'>(() =>
    window.matchMedia('(min-width: 700px)').matches ? 'graph' : 'list',
  )
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const shown = coursesToShow(courses, {
    program,
    grades,
    metByHand: progress.metByHand,
    isPlanned,
  })
  const shownIds = shown.map((c) => c.id).join()
  const selected = shown.find((c) => c.id === selectedId)

  /** Ignores spaces and capitals, so "cmpt225" finds CMPT 225. */
  const plain = (text: string) => text.toLowerCase().replaceAll(' ', '')
  const isFound = (c: Course) => plain(`${c.id} ${c.title}`).includes(plain(search))

  const cardFor = (course: Course) => (
    <CourseCard
      course={course}
      status={statusOf(course)}
      grade={grades[course.id]}
      isPlanned={isPlanned(course.id)}
      onGrade={setGrade}
      onTogglePlanned={togglePlanned}
    />
  )

  return (
    <main>
      <header>
        <h1>SFU course roadmap</h1>
        <p>Enter the grades you have earned to see what you can take next.</p>
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      </header>

      <ProgramPicker
        programs={programs}
        choice={program && choice}
        onChange={(chosen) =>
          setProgress((p) => ({ ...p, program: chosen && `${chosen.calendar}/${chosen.path}` }))
        }
      />

      {program && choice && (
        <Requirements
          program={program}
          calendar={choice.calendar}
          grades={grades}
          metByHand={progress.metByHand}
          onToggleMet={(key) => toggle('metByHand', key)}
          onGrade={setGrade}
          canPlan={(id) => listed.has(id)}
          isPlanned={isPlanned}
          onTogglePlanned={togglePlanned}
        />
      )}

      {others.length > 0 && (
        <section>
          <h2>Other prerequisites</h2>
          <p>Tick the ones you have met.</p>
          {others.map((o) => (
            <label key={o} className="check">
              <input
                type="checkbox"
                checked={otherMet.has(o)}
                onChange={() => toggle('otherMet', o)}
              />
              {o}
            </label>
          ))}
        </section>
      )}

      <section>
        <h2>Courses</h2>
        <div className="controls" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
            Graph
          </button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            List
          </button>
        </div>
        {view === 'graph' && (
          <>
            <p className="note">
              A solid arrow means you need the course. A dashed arrow means it is one of several
              options. Options outside this graph are hidden, so click a course to see everything SFU
              accepts.{' '}
              {program
                ? 'To add electives, open a requirement above and tick "Plan to take".'
                : 'Without a program, this shows 100 and 200-level courses. To add others, use the list.'}
            </p>
            {selected && <div className="details">{cardFor(selected)}</div>}
            <Suspense fallback={<p>Loading the graph…</p>}>
              <CourseGraph
                key={shownIds}
                graph={buildGraph(shown)}
                statusOf={statusOf}
                needsMore={(c) => statusOf(c) === 'locked' && unmetOthers(c, otherMet).length > 0}
                selected={selected?.id ?? null}
                onSelect={setSelectedId}
              />
            </Suspense>
          </>
        )}
      </section>

      {view === 'list' && (
        <label className="check">
          Find a course
          <input
            type="search"
            placeholder="Code or title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      )}
      {view === 'list' &&
        SECTIONS.map(({ status, title, empty }) => {
          const matching = courses.filter((c) => statusOf(c) === status && isFound(c))
          return (
            <section key={status}>
              <h2>
                {title} ({matching.length})
              </h2>
              {matching.length === 0 && <p>{search ? 'No matching courses.' : empty}</p>}
              <ul className="cards">
                {matching.map((c) => (
                  <li key={c.id}>{cardFor(c)}</li>
                ))}
              </ul>
            </section>
          )
        })}

      <section>
        <h2>Suggested order</h2>
        <label className="check">
          Courses per term, at most
          <select
            value={maxPerTerm}
            onChange={(e) => setProgress((p) => ({ ...p, maxPerTerm: Number(e.target.value) }))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {planned.length === 0 && <p>No courses left to plan.</p>}
        <ol className="terms">
          {plan.terms.map((term, i) => (
            <li key={term.join()}>
              <strong>Term {i + 1}:</strong> {term.join(', ')}
            </li>
          ))}
        </ol>
        {plan.unplaced.length > 0 && (
          <div className="warning">
            <p>These don't fit yet. Plan or tick off what they need:</p>
            <ul>
              {plan.unplaced.map((id) => (
                <li key={id}>
                  <strong>{id}</strong> needs{' '}
                  {describeMissing(
                    courses.find((c) => c.id === id)!.prereq,
                    { grades, otherMet, ready },
                    listed,
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {notAdded.length > 0 && (
          <p className="warning">
            Required but not in this order, because SFU has no recent outline for them:{' '}
            {notAdded.join(', ')}.
          </p>
        )}
        <p className="note">
          This assumes you earn the grades needed and that every course runs every term. Confirm your
          plan with SFU's calendar or an advisor.
        </p>
      </section>

      {unlisted.length > 0 && (
        <details>
          <summary>Taken a course that isn't listed?</summary>
          <p>These also count as prerequisites.</p>
          <ul className="unlisted">
            {unlisted.map((id) => (
              <li key={id}>
                {id} <GradeSelect id={id} grade={grades[id]} onChange={setGrade} />
              </li>
            ))}
          </ul>
        </details>
      )}

      <Backup progress={progress} onImport={setProgress} />

      <footer className="note">
        <a href="/privacy.html">Privacy</a>
      </footer>
    </main>
  )
}
