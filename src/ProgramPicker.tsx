import { compareCalendars } from './lib/programs.ts'
import type { ProgramChoice } from './lib/programs.ts'
import type { Program } from './types.ts'

/** "2027/spring" as "Spring 2027". */
function calendarName(calendar: string): string {
  const [year, term] = calendar.split('/')
  return `${term[0].toUpperCase()}${term.slice(1)} ${year}`
}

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
        Your program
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
              {name}
            </option>
          ))}
        </select>
      </label>
      {choice && (
        <>
          <label className="check">
            Calendar
            <select
              value={choice.calendar}
              onChange={(e) => props.onChange({ ...choice, calendar: e.target.value })}
            >
              {calendarsOf(choice.path).map((c) => (
                <option key={c} value={c}>
                  {calendarName(c)}
                </option>
              ))}
            </select>
          </label>
          <p className="note">
            Requirements can change between calendars. Ask an advisor which one applies to you.
          </p>
        </>
      )}
    </section>
  )
}
