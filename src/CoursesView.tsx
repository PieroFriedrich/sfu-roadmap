import { useState } from 'react'
import { CourseCard } from './CourseCard.tsx'
import { courses } from './data/courses.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { listRequirements } from './lib/prereqs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import type { Course, Status } from './types.ts'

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

/** Ignores spaces and capitals, so "cmpt225" finds CMPT 225. */
const plain = (text: string) => text.toLowerCase().replaceAll(' ', '')

/** Every course, with search, and the prerequisites that aren't in the list. */
export function CoursesView({ roadmap }: { roadmap: Roadmap }) {
  const { grades, otherMet, statusOf, isPlanned, setGrade, toggleOther, togglePlanned } = roadmap
  const [search, setSearch] = useState('')
  const isFound = (c: Course) => plain(`${c.id} ${c.title}`).includes(plain(search))

  return (
    <>
      <h1>Courses</h1>
      <details>
        <summary>Other prerequisites ({others.filter((o) => otherMet.has(o)).length} met)</summary>
        <p>Tick the ones you have met.</p>
        {others.map((o) => (
          <label key={o} className="check">
            <input type="checkbox" checked={otherMet.has(o)} onChange={() => toggleOther(o)} />
            {o}
          </label>
        ))}
      </details>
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

      <label className="check">
        Find a course
        <input
          type="search"
          placeholder="Code or title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {SECTIONS.map(({ status, title, empty }) => {
        const matching = courses.filter((c) => statusOf(c) === status && isFound(c))
        return (
          <section key={status}>
            <h2>
              {title} ({matching.length})
            </h2>
            {matching.length === 0 && <p>{search ? 'No matching courses.' : empty}</p>}
            <ul className="cards">
              {matching.map((c) => (
                <li key={c.id}>
                  <CourseCard
                    course={c}
                    status={status}
                    grade={grades[c.id]}
                    isPlanned={isPlanned(c.id)}
                    onGrade={setGrade}
                    onTogglePlanned={togglePlanned}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
