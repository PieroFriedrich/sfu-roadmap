import { termName } from './lib/offerings.ts'
import { compareCalendars, splitName } from './lib/programs.ts'
import type { ProgramChoice } from './lib/programs.ts'
import type { Program } from './types.ts'

export function ProgramPicker(props: {
  programs: Program[]
  choice: ProgramChoice | undefined
  onChange: (choice: ProgramChoice | null) => void
}) {
  const { programs, choice } = props
  const calendarsOf = (path: string) =>
    programs
      .filter((p) => p.path === path)
      .flatMap((p) => p.calendars)
      .sort((a, b) => compareCalendars(b, a))
  const names = new Map(programs.map((p) => [p.path, p.name]))

  return (
    <section>
      <h2>Program</h2>
      <label className="check">
        <span className="label">Your program</span>
        <select
          value={choice?.path ?? ''}
          onChange={(e) => {
            const path = e.target.value
            props.onChange(path ? { path, calendar: calendarsOf(path)[0] } : null)
          }}
        >
          <option value="">None chosen</option>
          {[...names].map(([path, name]) => (
            <option key={path} value={path}>
              {splitName(name).title}
            </option>
          ))}
        </select>
      </label>
      {choice && (
        <>
          <p className="note">{splitName(names.get(choice.path)!).degree}</p>
          <label className="check">
            <span className="label">Calendar (when you started)</span>
            <select
              value={choice.calendar}
              onChange={(e) => props.onChange({ ...choice, calendar: e.target.value })}
            >
              {calendarsOf(choice.path).map((c) => (
                <option key={c} value={c}>
                  {termName(c)}
                </option>
              ))}
            </select>
          </label>
          <p className="note">
            Requirements change over the years. Ask an advisor if you are not sure which one applies to you.
          </p>
        </>
      )}
    </section>
  )
}
