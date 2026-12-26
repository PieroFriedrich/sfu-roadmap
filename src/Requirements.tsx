import { useState } from 'react'
import { catalog } from './data/programs.ts'
import { GradeSelect } from './GradeSelect.tsx'
import { checkRule, coursesIn } from './lib/programs.ts'
import { countsToward } from './lib/units.ts'
import type { RequirementStatus } from './lib/programs.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import { ProgressCard } from './ProgressCard.tsx'
import { statusName } from './data/offerings.ts'
import type { Grades, Program, Rule } from './types.ts'

function describe({ status, byHand }: RequirementStatus): string {
  if (status.met) return '✓ Met'
  if (byHand) return '✓ Marked as met'
  if (status.counting === 'check') return 'Check this yourself'
  const noun = status.need === 1 ? status.counting.slice(0, -1) : status.counting
  const missing = status.have >= status.need ? ', but a required course is missing' : ''
  return `${status.have} of ${status.need} ${noun}${missing}`
}

/** Courses to list under a requirement, split into named groups where the rule has them. */
function choicesFor(rule: Rule, known: string[]): [name: string, ids: string[]][] {
  if ('areas' in rule) return Object.entries(rule.of)
  if ('either' in rule) return rule.either.map((r, i) => [`Option ${i + 1}`, coursesIn(r)])
  if ('units' in rule && !rule.of) {
    return [['Courses that count', known.filter((id) => countsToward(rule, id))]]
  }
  const ids = coursesIn(rule)
  return ids.length > 0 ? [['', ids]] : []
}

/** A course that counts toward a requirement, with its grade and whether you plan to take it. */
function Choice({ id, roadmap }: { id: string; roadmap: Roadmap }) {
  const course = roadmap.courses.find((c) => c.id === id)
  const status = course && roadmap.statusOf(course)
  return (
    <li className="option">
      <span className="name">
        {id}: {catalog[id]?.title}
      </span>
      {status && <span className={`tag ${status}`}>{statusName(id, status)}</span>}
      <GradeSelect id={id} grade={roadmap.grades[id]} onChange={roadmap.setGrade} />
      {!course && <span className="note">No recent SFU outline</span>}
      {course && status !== 'completed' && (
        <label className="check">
          <input
            type="checkbox"
            checked={roadmap.isPlanned(id)}
            onChange={() => roadmap.togglePlanned(id)}
          />
          Plan to take
        </label>
      )}
    </li>
  )
}

function Item(props: { item: RequirementStatus; roadmap: Roadmap; ifPlanned: Grades }) {
  const { item, roadmap } = props
  const { requirement, key, status, byHand, met } = item
  const known = roadmap.courses.map((c) => c.id)
  const later = checkRule(requirement.rule, props.ifPlanned, catalog)
  const planned = !met && later.need === status.need ? Math.min(later.have, later.need) : 0
  const percent = (share: number) => `${Math.round(share * 100)}%`

  return (
    <li className={met ? 'done' : undefined}>
      <details>
        <summary>
          <span className="name">{requirement.title}</span>
          <span className={met ? 'met' : undefined}>
            {describe(item)}
            {planned > status.have && `, ${planned} with your plan`}
          </span>
          {status.counting !== 'check' && !met && (
            <span className="bar" aria-hidden="true">
              <span className="planned" style={{ width: percent(planned / status.need) }} />
              <span className="done" style={{ width: percent(item.share) }} />
            </span>
          )}
        </summary>
        <blockquote>
          {requirement.text.map((line) => (
            <p key={line}>{line.replace(/^#+ /, '')}</p>
          ))}
        </blockquote>

        {choicesFor(requirement.rule, known).map(([name, ids]) => (
          <div key={name}>
            {name && <h3>{name}</h3>}
            <ul>
              {ids.map((id) => (
                <Choice key={id} id={id} roadmap={roadmap} />
              ))}
            </ul>
          </div>
        ))}

        {!status.met && (
          <label className="check">
            <input type="checkbox" checked={byHand} onChange={() => roadmap.toggleMet(key)} />
            {status.counting === 'check'
              ? 'I have met this'
              : 'Met another way, such as transfer credit or an approved substitution'}
          </label>
        )}
      </details>
    </li>
  )
}

/** What a program needs to graduate. Give this the program's id as `key`. */
export function Requirements({ program, roadmap }: { program: Program; roadmap: Roadmap }) {
  const groups = roadmap.groups ?? []
  // Met ones go last, but only when you open this, so nothing moves away while you're using it.
  const [last] = useState(
    () => new Set(groups.flatMap((g) => g.items.filter((i) => i.met).map((i) => i.key))),
  )
  const planned = roadmap.courses.filter(
    (c) => roadmap.isPlanned(c.id) && roadmap.statusOf(c) !== 'completed',
  )
  const ifPlanned: Grades = {
    ...roadmap.grades,
    ...Object.fromEntries(planned.map((c) => [c.id, 'A' as const])),
  }

  return (
    <>
      <div className="summary">
        <ProgressCard groups={groups} />
        <div className="note">
          {program.note && <p>{program.note}</p>}
          <p>
            This is a planning aid. SFU decides whether you can graduate, so check with an advisor.
            From the{' '}
            <a
              href={`https://www.sfu.ca/students/calendar/${roadmap.choice?.calendar}/programs/${program.path}.html`}
              target="_blank"
              rel="noreferrer"
            >
              SFU calendar
            </a>
            .
          </p>
        </div>
      </div>

      {groups.map((group) => (
        <section key={group.id}>
          <h2>
            {group.name}{' '}
            <span className="count">
              {group.met} of {group.items.length} met
            </span>
          </h2>
          {group.id === 'check' && (
            <p className="note">The app can't check these, so tick them off yourself.</p>
          )}
          <ul className="requirements">
            {[
              ...group.items.filter((i) => !last.has(i.key)),
              ...group.items.filter((i) => last.has(i.key)),
            ].map((item) => (
              <Item key={item.key} item={item} roadmap={roadmap} ifPlanned={ifPlanned} />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
