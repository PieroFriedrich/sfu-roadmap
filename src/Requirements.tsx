import { catalog } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { checkRule, coursesIn, requirementKey } from './lib/programs.ts'
import type { RuleStatus } from './lib/programs.ts'
import type { Grade, Grades, Program, Rule } from './types.ts'

function describe(status: RuleStatus, byHand: boolean): string {
  if (status.met) return 'Met'
  if (byHand) return 'Marked as met'
  if (status.counting === 'check') return 'Check this yourself'
  const noun = status.need === 1 ? status.counting.slice(0, -1) : status.counting
  return `${status.have} of ${status.need} ${noun}`
}

/** Courses to list under a requirement, split into named groups where the rule has them. */
function groupsOf(rule: Rule): [name: string, ids: string[]][] {
  if ('areas' in rule) return Object.entries(rule.of)
  if ('either' in rule) return rule.either.map((r, i) => [`Option ${i + 1}`, coursesIn(r)])
  const ids = coursesIn(rule)
  return ids.length > 0 ? [['', ids]] : []
}

/** Checklist of what a program needs to graduate. */
export function Requirements(props: {
  program: Program
  /** The calendar the user chose, out of those this version covers. */
  calendar: string
  grades: Grades
  /** Requirements ticked off by hand, as "version id#requirement id". */
  metByHand: string[]
  onToggleMet: (key: string) => void
  onGrade: (id: string, grade: Grade | undefined) => void
  /** Whether a course's prerequisites are known, so it can be put in order. */
  canPlan: (id: string) => boolean
  isPlanned: (id: string) => boolean
  onTogglePlanned: (id: string) => void
}) {
  const { program, grades } = props
  const items = program.requirements.map((requirement) => {
    const key = requirementKey(program, requirement.id)
    const status = checkRule(requirement.rule, grades, catalog)
    const byHand = props.metByHand.includes(key)
    return { requirement, key, status, byHand, met: status.met || byHand }
  })

  return (
    <section>
      <h2>
        Requirements ({items.filter((i) => i.met).length} of {items.length} met)
      </h2>
      {program.note && <p>{program.note}</p>}
      <p className="note">
        This is a planning aid. SFU decides whether you can graduate, so check with an advisor. From
        the{' '}
        <a
          href={`https://www.sfu.ca/students/calendar/${props.calendar}/programs/${program.path}.html`}
          target="_blank"
          rel="noreferrer"
        >
          SFU's calendar
        </a>
        .
      </p>

      <ul className="requirements">
        {items.map(({ requirement, key, status, byHand, met }) => (
          <li key={key}>
            <details>
              <summary>
                <span className="name">{requirement.title}</span>
                <span className={met ? 'status met' : 'status'}>{describe(status, byHand)}</span>
              </summary>
              <blockquote>
                {requirement.text.map((line) => (
                  <p key={line}>{line.replace(/^#+ /, '')}</p>
                ))}
              </blockquote>

              {groupsOf(requirement.rule).map(([name, ids]) => (
                <div key={name}>
                  {name && <h3>{name}</h3>}
                  <ul>
                    {ids.map((id) => (
                      <li key={id} className="option">
                        <span className="name">
                          {id}: {catalog[id]?.title}
                        </span>
                        <GradeSelect id={id} grade={grades[id]} onChange={props.onGrade} />
                        {props.canPlan(id) ? (
                          <label className="check">
                            <input
                              type="checkbox"
                              checked={props.isPlanned(id)}
                              onChange={() => props.onTogglePlanned(id)}
                            />
                            Plan to take
                          </label>
                        ) : (
                          <span className="note">Prerequisites not added yet</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {!status.met && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={byHand}
                    onChange={() => props.onToggleMet(key)}
                  />
                  {status.counting === 'check'
                    ? 'I have met this'
                    : 'Met another way, such as transfer credit or an approved substitution'}
                </label>
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
