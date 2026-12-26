import { useState } from 'react'
import { CourseCard } from './CourseCard.tsx'
import { courses } from './data/courses.ts'
import { highSchool, notCourses, unitsNeeded } from './data/others.ts'
import { unitsOf } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { isEarned, listRequirements } from './lib/prereqs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import { STATUS_NAMES } from './types.ts'
import type { Course, Status } from './types.ts'
import { UnitsNeed } from './UnitsNeed.tsx'

const ORDER: Status[] = ['available', 'locked', 'completed']

const listed = new Set(courses.map((c) => c.id))
/** Courses that count as prerequisites but aren't in courses.json. */
const unlisted = [...new Set(courses.flatMap((c) => listRequirements(c.prereq).courses))]
  .filter((id) => !listed.has(id))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

/** Ignores spaces and capitals, so "cmpt225" finds CMPT 225. */
const plain = (text: string) => text.toLowerCase().replaceAll(' ', '')

/** Every course, with search, and the prerequisites that aren't in the list. */
export function CoursesView({ roadmap }: { roadmap: Roadmap }) {
  const { grades, otherMet, statusOf, isPlanned, setGrade, toggleOther, togglePlanned } = roadmap
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Status | null>(null)
  const othersMet =
    [...highSchool, ...notCourses].filter((o) => otherMet.has(o)).length +
    unitsNeeded.filter((u) => isEarned(u, grades, otherMet, unitsOf)).length
  const isFound = (c: Course) => plain(`${c.id} ${c.title}`).includes(plain(search))
  const found = courses.filter(isFound)
  const shown = ORDER.filter((s) => filter === null || s === filter).flatMap((status) =>
    found.filter((c) => statusOf(c) === status),
  )

  return (
    <>
      <h1>Courses</h1>
      <details>
        <summary>Other prerequisites ({othersMet} met)</summary>
        <div className="others">
          {[
            { name: 'High school', items: highSchool },
            { name: 'Other', items: notCourses },
          ].map(({ name, items }) => (
            <section key={name}>
              <h2>{name}</h2>
              <p className="note">Tick the ones you have met.</p>
              {items.map((o) => (
                <label key={o} className="check">
                  <input type="checkbox" checked={otherMet.has(o)} onChange={() => toggleOther(o)} />
                  {o}
                </label>
              ))}
            </section>
          ))}
          <section>
            <h2>Units</h2>
            <p className="note">Counted from your grades.</p>
            {unitsNeeded.map((u) => (
              <UnitsNeed key={u.tick} need={u} roadmap={roadmap} />
            ))}
          </section>
        </div>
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

      <div className="controls">
        <label className="check">
          Find a course
          <input
            type="search"
            placeholder="Code or title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="filters" role="group" aria-label="Show">
          <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>
            All ({found.length})
          </button>
          {ORDER.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {STATUS_NAMES[status]} ({found.filter((c) => statusOf(c) === status).length})
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p>No matching courses.</p>}
      <ul className="cards">
        {shown.map((c) => (
          <li key={c.id}>
            <CourseCard
              course={c}
              status={statusOf(c)}
              grade={grades[c.id]}
              isPlanned={isPlanned(c.id)}
              onGrade={setGrade}
              onTogglePlanned={togglePlanned}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
