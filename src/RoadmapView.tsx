import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { CoursePanel } from './CoursePanel.tsx'
import { hasEnded } from './data/offerings.ts'
import { programs, unitsOf } from './data/programs.ts'
import { FirstSteps } from './FirstSteps.tsx'
import { buildGraph, coursesToShow, needsMoreThanCourses } from './lib/graph.ts'
import { needsFirstSteps } from './lib/programs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import { PhoneRoadmap } from './PhoneRoadmap.tsx'
import { ProgramPicker } from './ProgramPicker.tsx'
import { ProgressCard } from './ProgressCard.tsx'
import type { Course } from './types.ts'

// Loaded only when shown, because it brings the graph libraries with it.
const CourseGraph = lazy(() => import('./CourseGraph.tsx'))

// Matches the phone styles in App.css.
const phone = window.matchMedia('(max-width: 699px)')
function subscribe(listener: () => void) {
  phone.addEventListener('change', listener)
  return () => phone.removeEventListener('change', listener)
}

/** Wide enough for the card to sit beside the graph. Matches App.css. */
const wide = window.matchMedia('(min-width: 1200px)')

/** The graph, filling the screen, with a card on the side. */
export function RoadmapView(props: {
  roadmap: Roadmap
  /** Opens the example. Left out when there is progress it would hide. */
  onExample?: () => void
}) {
  const { roadmap } = props
  const { courses, program, grades, statusOf, isPlanned } = roadmap
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hasTicked, setHasTicked] = useState(false)
  const isPhone = useSyncExternalStore(subscribe, () => phone.matches)
  const metByHand = roadmap.progress.metByHand
  const shown = coursesToShow(courses, { program, grades, metByHand, isPlanned, hasEnded })
  const shownIds = new Set(shown.map((c) => c.id))
  const graph = buildGraph(shown)
  const selected = shown.find((c) => c.id === selectedId)
  const drawing = {
    graph,
    statusOf,
    needsMore: (c: Course) =>
      statusOf(c) === 'locked' &&
      !hasEnded(c.id) &&
      needsMoreThanCourses(c, grades, roadmap.otherMet, unitsOf),
    selected: selected?.id ?? null,
    onSelect: setSelectedId,
  }

  const hasGrades = Object.values(grades).some(Boolean)
  // Ticking a box in the first steps doesn't close them, since there may be more to tick.
  const isNew = !hasGrades && (hasTicked || needsFirstSteps(program, roadmap.otherMet))

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedId(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])

  return (
    <div className="roadmap">
      <h1 className="hidden">Course roadmap</h1>
      <div className="graph-area">
        {isPhone ? (
          <PhoneRoadmap {...drawing} />
        ) : (
          <Suspense fallback={<p className="loading">Loading the roadmap…</p>}>
            <CourseGraph key={[...shownIds].join()} {...drawing} />
          </Suspense>
        )}
      </div>
      {selected && (
        <CoursePanel
          key={selected.id}
          course={selected}
          roadmap={roadmap}
          arrows={graph.arrows}
          shown={shownIds}
          onSelect={setSelectedId}
        />
      )}
      {/* On smaller screens this is a strip above the graph, so it stays when a course is open. */}
      <aside
        className={selected ? 'panel program-card behind' : 'panel program-card'}
        aria-label="Your program"
      >
        {isNew ? (
          <FirstSteps roadmap={roadmap} isOpen={wide.matches} onTick={() => setHasTicked(true)} />
        ) : (
          roadmap.groups && <ProgressCard groups={roadmap.groups} isLink />
        )}
        <ProgramPicker
          programs={programs}
          choice={roadmap.choice}
          onChange={roadmap.setProgram}
        />
        {props.onExample && (
          <button type="button" className="primary" onClick={props.onExample}>
            See an example
          </button>
        )}
        <details>
          <summary>How to read this</summary>
          <ul className="legend">
            {isPhone ? (
              <li>Courses in each step can need any of the steps above.</li>
            ) : (
              <>
                <li>Lines run down from a course to what it leads to.</li>
                <li>A dashed line means the course is one of several options.</li>
              </>
            )}
            <li>
              {isPhone ? 'Tap' : 'Click'} a course to see all it needs and to enter your grade.
            </li>
            <li>
              {program
                ? 'Electives appear once you tick "Plan to take" under Requirements.'
                : 'Without a program, this shows 100 and 200-level courses.'}
            </li>
          </ul>
        </details>
      </aside>
    </div>
  )
}
