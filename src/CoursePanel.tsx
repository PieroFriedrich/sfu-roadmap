import { statusName } from './data/offerings.ts'
import { unitsOf } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import type { Arrow } from './lib/graph.ts'
import { isEarned } from './lib/prereqs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import { PrereqText } from './PrereqText.tsx'
import { RunsIn } from './RunsIn.tsx'
import type { Course, Prereq } from './types.ts'
import { UnitsNeed } from './UnitsNeed.tsx'

/** One requirement and everything inside it, ticked where it is met. */
function Need(props: {
  prereq: Prereq
  roadmap: Roadmap
  /** Courses in the graph, which can be opened. */
  shown: ReadonlySet<string>
  onSelect: (id: string) => void
}) {
  const { prereq, roadmap, shown, onSelect } = props
  const met = isEarned(prereq, roadmap.grades, roadmap.otherMet, unitsOf)

  if ('units' in prereq) return <UnitsNeed need={prereq} roadmap={roadmap} />
  if ('other' in prereq) {
    return (
      <label className="check">
        <input type="checkbox" checked={met} onChange={() => roadmap.toggleOther(prereq.other)} />
        {prereq.other}
      </label>
    )
  }
  if ('course' in prereq) {
    const { course, minGrade, concurrent } = prereq
    return (
      <span className={met ? 'need met' : 'need'}>
        <span aria-hidden="true">{met ? '✓' : '○'}</span>{' '}
        {shown.has(course) ? (
          <button type="button" className="link" onClick={() => onSelect(course)}>
            {course}
          </button>
        ) : (
          course
        )}
        <span className="note">
          {minGrade && ` ${minGrade} or better`}
          {concurrent && ', or in the same term'}
        </span>
        {met && <span className="hidden"> (met)</span>}
      </span>
    )
  }
  const parts = 'all' in prereq ? prereq.all : prereq.any
  return (
    <>
      <span className={met ? 'met' : undefined}>
        {'all' in prereq ? 'All of:' : 'One of:'}
        {met && ' ✓ met'}
      </span>
      <ul className="needs">
        {parts.map((part, i) => (
          <li key={i}>
            <Need {...props} prereq={part} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Everything about the course chosen in the graph. */
export function CoursePanel(props: {
  course: Course
  roadmap: Roadmap
  arrows: Arrow[]
  shown: ReadonlySet<string>
  onSelect: (id: string | null) => void
}) {
  const { course, roadmap, shown, onSelect } = props
  const status = roadmap.statusOf(course)
  const unlocks = props.arrows.filter((a) => a.from === course.id).map((a) => a.to)

  return (
    <aside className="panel" aria-label={`${course.id} details`}>
      <div className="panel-top">
        <h2>{course.id}</h2>
        <span className={`tag ${status}`}>{statusName(course.id, status)}</span>
        <button
          type="button"
          className="quiet"
          aria-label="Close details"
          onClick={() => onSelect(null)}
        >
          ✕
        </button>
      </div>
      <p className="title">
        {course.title} · {course.units} units
      </p>
      <RunsIn id={course.id} />
      <div className="controls">
        <GradeSelect id={course.id} grade={roadmap.grades[course.id]} onChange={roadmap.setGrade} />
        {status !== 'completed' && (
          <label className="check">
            <input
              type="checkbox"
              checked={roadmap.isPlanned(course.id)}
              onChange={() => roadmap.togglePlanned(course.id)}
            />
            Plan to take
          </label>
        )}
      </div>

      <h3>Needs</h3>
      {course.prereq ? (
        <>
          <div>
            <Need prereq={course.prereq} roadmap={roadmap} shown={shown} onSelect={onSelect} />
          </div>
          <details>
            <summary>SFU's wording</summary>
            <PrereqText course={course} />
          </details>
        </>
      ) : (
        <PrereqText course={course} />
      )}

      <h3>Leads to</h3>
      {unlocks.length > 0 ? (
        <ul className="chips">
          {unlocks.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onSelect(id)}>
                {id}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">Nothing else in this roadmap.</p>
      )}
    </aside>
  )
}
