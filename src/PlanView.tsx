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

  return (
    <section>
      <h1>Suggested order</h1>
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
      {planned.length === 0 && <p>No courses left to plan.</p>}
      <ol className="terms">
        {plan.terms.map((term, i) => (
          <li key={term.join()}>
            <strong>Term {i + 1}:</strong> {term.join(', ')}
          </li>
        ))}
      </ol>
      {plan.unplaced.length > 0 && (
        <div className="warning">
          <p>These don't fit yet. Plan or tick off what they need:</p>
          <ul>
            {plan.unplaced.map((id) => (
              <li key={id}>
                <strong>{id}</strong> needs{' '}
                {describeMissing(
                  courses.find((c) => c.id === id)!.prereq,
                  { grades, otherMet, ready },
                  listed,
                )}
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
