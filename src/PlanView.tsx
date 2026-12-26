import { offerings } from './data/offerings.ts'
import { unitsOf } from './data/programs.ts'
import { formatDate } from './lib/dates.ts'
import {
  describePattern,
  firstTerm,
  isGone,
  mayRun,
  patternOf,
  termName,
  termOn,
  termsFrom,
} from './lib/offerings.ts'
import { chainLengths, describeMissing, meetsGrade, planTerms } from './lib/prereqs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'

/** The suggested order, term by term. */
export function PlanView({ roadmap }: { roadmap: Roadmap }) {
  const { courses, grades, otherMet, required, statusOf, isPlanned, setProgress } = roadmap
  const { maxPerTerm, startTerm, summers } = roadmap.progress
  const listed = new Set(courses.map((c) => c.id))
  const planned = courses.filter((c) => statusOf(c) !== 'completed' && isPlanned(c.id))
  const notAdded = [...(required ?? [])].filter(
    (id) => !listed.has(id) && !meetsGrade(grades[id], null),
  )
  const today = termOn(new Date())
  const start = firstTerm(startTerm, today, summers)
  // Longer than any plan: each course can wait at most a year.
  const names = termsFrom(start, planned.length * 3 + 3, summers)

  // When a term is full, courses that run less often go first, then those that hold up the most.
  const chains = chainLengths(planned)
  const seasonsOf = (id: string) =>
    patternOf(id, offerings)?.seasons.filter((s) => summers || s !== 'summer').length ?? 3
  const byUrgency = [...planned].sort(
    (a, b) => seasonsOf(a.id) - seasonsOf(b.id) || chains.get(b.id)! - chains.get(a.id)!,
  )
  const plan = planTerms(byUrgency, grades, otherMet, maxPerTerm, unitsOf, (id, term) =>
    mayRun(id, names[term], offerings),
  )
  const rare = plan.terms.flat().filter((id) => patternOf(id, offerings)?.isRare)
  const ready = new Set(plan.terms.flat())
  const courseOf = (id: string) => courses.find((c) => c.id === id)!
  const totalUnits = (ids: string[]) => ids.reduce((sum, id) => sum + unitsOf(id), 0)

  function whyNot(id: string): string {
    const missing = describeMissing(courseOf(id).prereq, { grades, otherMet, ready, unitsOf }, listed)
    if (isGone(id, offerings)) {
      const last = termName(offerings.courses[id]!.at(-1)!)
      return `has not been listed since ${last}. Ask an advisor if it will run again or what can replace it`
    }
    if (missing) return `needs ${missing}`
    return 'has only run in summer, so tick "Take courses in summer" to include it'
  }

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
        <label className="check">
          First term
          <select
            value={start}
            onChange={(e) => setProgress((p) => ({ ...p, startTerm: e.target.value }))}
          >
            {[...new Set([...termsFrom(today, 9, true), start])].map((t) => (
              <option key={t} value={t}>
                {termName(t)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={summers}
            onChange={() => setProgress((p) => ({ ...p, summers: !p.summers }))}
          />
          Take courses in summer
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
          <li key={names[i]}>
            <div className="card-top">
              <h2>{termName(names[i])}</h2>
              <span className="note">
                Term {i + 1} · {totalUnits(term)} units
              </span>
            </div>
            {term.length === 0 && (
              <p className="note">Nothing you still need usually runs this term.</p>
            )}
            <ul>
              {term.map((id) => (
                <li key={id}>
                  <strong>{id}</strong>
                  <span className="note">{courseOf(id).title}</span>
                  {rare.includes(id) && <span className="note warning">{describePattern(id, offerings)}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      {plan.unplaced.length > 0 && (
        <div className="choice">
          <h2 className="warning">Not placed yet ({plan.unplaced.length})</h2>
          <p>Plan or tick off what these need, and they will join the terms above if SFU still offers them.</p>
          <ul className="unplaced">
            {plan.unplaced.map((id) => (
              <li key={id}>
                <strong>{id}</strong> {whyNot(id)}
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
        This assumes you earn the grades needed. Terms are a guess from{' '}
        <a href="https://www.sfu.ca/outlines.html" target="_blank" rel="noreferrer">
          SFU's course outlines
        </a>
        , {termName(offerings.terms[0])} to {termName(offerings.terms.at(-1)!)}, checked on{' '}
        {formatDate(offerings.fetchedAt)}. A listed course can still be cancelled, so confirm your plan with SFU
        or an advisor.
      </p>
    </section>
  )
}
