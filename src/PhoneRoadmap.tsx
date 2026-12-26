import { useEffect, useRef } from 'react'
import './CourseBox.css'
import { inSteps } from './lib/graph.ts'
import type { CourseGraph } from './lib/graph.ts'
import { statusName } from './data/offerings.ts'
import type { Course, Status } from './types.ts'

/** The roadmap for phones: courses in steps, with words instead of lines when you tap one. */
export function PhoneRoadmap(props: {
  graph: CourseGraph
  statusOf: (course: Course) => Status
  needsMore: (course: Course) => boolean
  selected: string | null
  onSelect: (id: string | null) => void
}) {
  const { graph, selected, statusOf } = props
  const { steps, alone } = inSteps(graph)
  const chosen = useRef<HTMLButtonElement>(null)

  // The details cover the lower half of the screen. App.css leaves space above the course, so you
  // also see what leads to it.
  useEffect(() => {
    chosen.current?.scrollIntoView({ block: 'start' })
  }, [selected])

  function linkTo(id: string): string | null {
    if (graph.arrows.some((a) => a.from === id && a.to === selected)) return '↓ Needed'
    if (graph.arrows.some((a) => a.from === selected && a.to === id)) return '↑ Next'
    return null
  }

  function row(title: string, courses: Course[]) {
    return (
      <section key={title}>
        <h2>{title}</h2>
        <ul>
          {courses.map((course) => {
            const { id } = course
            const status = statusOf(course)
            const link = linkTo(id)
            const isFaded = selected !== null && id !== selected && !link
            return (
              <li key={id}>
                <button
                  type="button"
                  ref={id === selected ? chosen : undefined}
                  className={`box ${status}${id === selected ? ' selected' : ''}${link ? ' near' : ''}${isFaded ? ' faded' : ''}`}
                  aria-pressed={id === selected}
                  onClick={() => props.onSelect(id === selected ? null : id)}
                >
                  <strong>{id}</strong>
                  <span>
                    {statusName(id, status)}
                    {props.needsMore(course) && ' + more'}
                  </span>
                  {link && <span className="link-name">{link}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <div className={selected ? 'steps with-panel' : 'steps'}>
      {steps.map((courses, i) => row(`Step ${i + 1}`, courses))}
      {alone.length > 0 && row('Not linked to the others', alone)}
    </div>
  )
}
