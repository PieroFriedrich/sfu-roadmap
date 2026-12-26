import { lazy, Suspense, useEffect, useState } from 'react'
import { CoursePanel } from './CoursePanel.tsx'
import { programs } from './data/programs.ts'
import { buildGraph, coursesToShow, unmetOthers } from './lib/graph.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import { ProgramPicker } from './ProgramPicker.tsx'
import { ProgressCard } from './ProgressCard.tsx'

// Loaded only when shown, because it brings the graph libraries with it.
const CourseGraph = lazy(() => import('./CourseGraph.tsx'))

/** The graph, filling the screen, with a card on the side. */
export function RoadmapView({ roadmap }: { roadmap: Roadmap }) {
  const { courses, program, grades, statusOf, isPlanned } = roadmap
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const metByHand = roadmap.progress.metByHand
  const shown = coursesToShow(courses, { program, grades, metByHand, isPlanned })
  const shownIds = new Set(shown.map((c) => c.id))
  const graph = buildGraph(shown)
  const selected = shown.find((c) => c.id === selectedId)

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
        <Suspense fallback={<p className="loading">Loading the roadmap…</p>}>
          <CourseGraph
            key={[...shownIds].join()}
            graph={graph}
            statusOf={statusOf}
            needsMore={(c) =>
              statusOf(c) === 'locked' && unmetOthers(c, roadmap.otherMet).length > 0
            }
            selected={selected?.id ?? null}
            onSelect={setSelectedId}
          />
        </Suspense>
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
        {roadmap.groups && <ProgressCard groups={roadmap.groups} isLink />}
        <ProgramPicker
          programs={programs}
          choice={roadmap.choice}
          onChange={roadmap.setProgram}
        />
        <details>
          <summary>How to read this</summary>
          <ul className="legend">
            <li>Lines run down from a course to what it leads to.</li>
            <li>A dashed line means the course is one of several options.</li>
            <li>Click a course to see all it needs and to enter your grade.</li>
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
