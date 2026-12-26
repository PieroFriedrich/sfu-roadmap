import { isLowerDivision } from './lib/programs.ts'
import type { Course } from './types.ts'

/** SFU's own words, with a pointer to the outline when an advanced course states nothing. */
export function PrereqText({ course }: { course: Course }) {
  return (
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
  )
}
