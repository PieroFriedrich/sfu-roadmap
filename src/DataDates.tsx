import { lastUpdated, UPDATED } from './data/updated.ts'
import { formatDate } from './lib/dates.ts'

/** When the course data was last updated, with the date of each part inside. */
export function DataDates() {
  return (
    <details className="dates">
      <summary>Course data updated {formatDate(lastUpdated)}</summary>
      <dl>
        {UPDATED.map(({ name, date }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{formatDate(date)}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
