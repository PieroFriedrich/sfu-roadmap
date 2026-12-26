import { describeMissing, meetsGrade, planTerms } from './lib/prereqs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'

/** The suggested order, term by term. */
export function PlanView({ roadmap }: { roadmap: Roadmap }) {
  const { courses, grades, otherMet, required, statusOf, isPlanned, setProgress } = roadmap
  const { maxPerTerm } = roadmap.progress
  const listed = new Set(courses.map((c) => c.id))
  const planned = courses.filter((c) => statusOf(c) !== 'completed' && isPlanned(c.id))
  const notAdded = [...(required ?? [])].filter(
    (id) => !listed.has(id) && !meetsGrade(grades[id], null),
  )
  const plan = planTerms(planned, grades, otherMet, maxPerTerm)
  const ready = new Set(plan.terms.flat())
  const courseOf = (id: string) => courses.find((c) => c.id === id)!
  const unitsOf = (ids: string[]) => ids.reduce((sum, id) => sum + courseOf(id).units, 0)

  return (
    <section>
      <h1>Suggested order</h1>
      <div className="controls">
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
        {ready.size > 0 && (
          <span>
            {ready.size} {ready.size === 1 ? 'course' : 'courses'} in {plan.terms.length}{' '}
            {plan.terms.length === 1 ? 'term' : 'terms'}
          </span>
        )}
      </div>
      {planned.length === 0 && (
        <p>No courses left to plan. Tick "Plan to take" on a course to add it.</p>
      )}

      <ol className="terms">
        {plan.terms.map((term, i) => (
          <li key={term.join()}>
            <div className="card-top">
              <h2>Term {i + 1}</h2>
              <span className="note">{unitsOf(term)} units</span>
            </div>
            <ul>
              {term.map((id) => (
                <li key={id}>
                  <strong>{id}</strong>
                  <span className="note">{courseOf(id).title}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      {plan.unplaced.length > 0 && (
        <div className="choice">
          <h2 className="warning">Not placed yet ({plan.unplaced.length})</h2>
          <p>Plan or tick off what these need, and they will join the terms above.</p>
          <ul className="unplaced">
            {plan.unplaced.map((id) => (
              <li key={id}>
                <strong>{id}</strong> needs{' '}
                {describeMissing(courseOf(id).prereq, { grades, otherMet, ready }, listed)}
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
  )
}
