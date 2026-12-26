import { statusName } from './data/offerings.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { PrereqText } from './PrereqText.tsx'
import { RunsIn } from './RunsIn.tsx'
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
      <div className="card-top">
        <h3>{course.id}</h3>
        <span className="tag">{statusName(course.id, status)}</span>
      </div>
      <p className="title">
        {course.title} · {course.units} units
      </p>
      <RunsIn id={course.id} />
      <PrereqText course={course} />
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
