import './App.css'
import { Backup } from './Backup.tsx'
import { courses } from './data/courses.ts'
import { programs } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { isUnlocked, listRequirements, meetsGrade, planTerms } from './lib/prereqs.ts'
import { requiredCourses } from './lib/programs.ts'
import { useProgress } from './lib/progress.ts'
import { Requirements } from './Requirements.tsx'
import type { Course, Grade } from './types.ts'

type Status = 'completed' | 'available' | 'locked'

const SECTIONS: { status: Status; title: string; empty: string }[] = [
  { status: 'available', title: 'Available', empty: 'Nothing is available yet.' },
  { status: 'locked', title: 'Locked', empty: 'Nothing is locked.' },
  { status: 'completed', title: 'Completed', empty: 'Enter a grade to complete a course.' },
]

const listed = new Set(courses.map((c) => c.id))
const requirements = courses.map((c) => listRequirements(c.prereq))
const others = [...new Set(requirements.flatMap((r) => r.others))]
/** Courses that count as prerequisites but aren't in courses.json. */
const unlisted = [...new Set(requirements.flatMap((r) => r.courses))]
  .filter((id) => !listed.has(id))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))

export default function App() {
  const [progress, setProgress] = useProgress()
  const { grades, excluded, included, maxPerTerm } = progress
  const program = programs.find((p) => p.id === progress.program)
  const required = program && requiredCourses(program)
  const otherMet = new Set(progress.otherMet)

  function statusOf(course: Course): Status {
    if (meetsGrade(grades[course.id], null)) return 'completed'
    return isUnlocked(course, grades, otherMet) ? 'available' : 'locked'
  }

  function setGrade(id: string, grade: Grade | undefined) {
    setProgress((p) => ({ ...p, grades: { ...p.grades, [id]: grade } }))
  }

  function toggle(list: 'otherMet' | 'metByHand', item: string) {
    setProgress((p) => ({
      ...p,
      [list]: p[list].includes(item) ? p[list].filter((x) => x !== item) : [...p[list], item],
    }))
  }

  /** Without a program, every course is planned unless you leave it out. */
  function isPlanned(id: string): boolean {
    if (included.includes(id)) return true
    return !excluded.includes(id) && (required?.has(id) ?? true)
  }

  function togglePlanned(id: string) {
    const add = !isPlanned(id)
    setProgress((p) => {
      const others = (list: string[]) => list.filter((x) => x !== id)
      return {
        ...p,
        included: add ? [...others(p.included), id] : others(p.included),
        excluded: add ? others(p.excluded) : [...others(p.excluded), id],
      }
    })
  }

  const planned = courses.filter((c) => statusOf(c) !== 'completed' && isPlanned(c.id))
  const notAdded = [...(required ?? [])].filter(
    (id) => !listed.has(id) && !meetsGrade(grades[id], null),
  )
  const plan = planTerms(planned, grades, otherMet, maxPerTerm)

  return (
    <main>
      <header>
        <h1>SFU course roadmap</h1>
        <p>Enter the grades you have earned to see what you can take next.</p>
      </header>

      <section>
        <h2>Program</h2>
        <label className="check">
          Your program
          <select
            value={program?.id ?? ''}
            onChange={(e) => setProgress((p) => ({ ...p, program: e.target.value || null }))}
          >
            <option value="">None chosen</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}, {p.calendar}
              </option>
            ))}
          </select>
        </label>
      </section>

      {program && (
        <Requirements
          program={program}
          grades={grades}
          metByHand={progress.metByHand}
          onToggleMet={(key) => toggle('metByHand', key)}
          onGrade={setGrade}
          canPlan={(id) => listed.has(id)}
          isPlanned={isPlanned}
          onTogglePlanned={togglePlanned}
        />
      )}

      {others.length > 0 && (
        <section>
          <h2>Other prerequisites</h2>
          <p>Tick the ones you have met.</p>
          {others.map((o) => (
            <label key={o} className="check">
              <input
                type="checkbox"
                checked={otherMet.has(o)}
                onChange={() => toggle('otherMet', o)}
              />
              {o}
            </label>
          ))}
        </section>
      )}

      {SECTIONS.map(({ status, title, empty }) => {
        const matching = courses.filter((c) => statusOf(c) === status)
        return (
          <section key={status}>
            <h2>
              {title} ({matching.length})
            </h2>
            {matching.length === 0 && <p>{empty}</p>}
            <ul className="cards">
              {matching.map((c) => (
                <li key={c.id} className={`card ${status}`}>
                  <h3>{c.id}</h3>
                  <p className="title">
                    {c.title} · {c.units} units
                  </p>
                  <p className="prereq">{c.prereqText || 'No prerequisites stated.'}</p>
                  <div className="controls">
                    <GradeSelect id={c.id} grade={grades[c.id]} onChange={setGrade} />
                    {status !== 'completed' && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={isPlanned(c.id)}
                          onChange={() => togglePlanned(c.id)}
                        />
                        Plan to take
                      </label>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}

      <section>
        <h2>Suggested order</h2>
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
          <p className="warning">
            Can't place {plan.unplaced.join(', ')}. Each needs a requirement you haven't met or
            planned, or a higher grade in a completed course.
          </p>
        )}
        {notAdded.length > 0 && (
          <p className="warning">
            Required but not in this order, because their prerequisites haven't been added yet:{' '}
            {notAdded.join(', ')}.
          </p>
        )}
        <p className="note">
          This assumes you earn the grades needed and that every course runs every term. Confirm your
          plan with SFU's calendar or an advisor.
        </p>
      </section>

      {unlisted.length > 0 && (
        <details>
          <summary>Taken a course that isn't listed?</summary>
          <p>These also count as prerequisites.</p>
          <ul className="unlisted">
            {unlisted.map((id) => (
              <li key={id}>
                {id} <GradeSelect id={id} grade={grades[id]} onChange={setGrade} />
              </li>
            ))}
          </ul>
        </details>
      )}

      <Backup progress={progress} onImport={setProgress} />
    </main>
  )
}
