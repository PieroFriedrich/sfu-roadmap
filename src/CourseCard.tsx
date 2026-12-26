import { GradeSelect } from './GradeSelect.tsx'
import { isLowerDivision } from './lib/programs.ts'
import type { Course, Grade, Status } from './types.ts'

/** A course's facts, with controls for its grade and whether it is planned. */
export function CourseCard(props: {
  course: Course
  status: Status
  grade: Grade | undefined
  isPlanned: boolean
  onGrade: (id: string, grade: Grade | undefined) => void
  onTogglePlanned: (id: string) => void
}) {
  const { course, status } = props
  return (
    <div className={`card ${status}`}>
      <h3>{course.id}</h3>
      <p className="title">
        {course.title} · {course.units} units
      </p>
      <p className="prereq">
        {course.prereqText || 'SFU states no prerequisites.'}
        {!course.prereqText && !isLowerDivision(course.id) && (
          <>
            {' '}
            It may still expect some, so check the{' '}
            <a
              href={`https://www.sfu.ca/outlines.html?${course.source}`}
              target="_blank"
              rel="noreferrer"
            >
              outline
            </a>
            .
          </>
        )}
      </p>
      <div className="controls">
        <GradeSelect id={course.id} grade={props.grade} onChange={props.onGrade} />
        {status !== 'completed' && (
          <label className="check">
            <input
              type="checkbox"
              checked={props.isPlanned}
              onChange={() => props.onTogglePlanned(course.id)}
            />
            Plan to take
          </label>
        )}
      </div>
    </div>
  )
}
