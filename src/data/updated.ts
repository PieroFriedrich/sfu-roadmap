import data from './offerings.json'
import dates from './updated.json'

/** When each part of the data was last updated, as "2026-12-26". */
export const UPDATED = [
  { name: 'Terms offered', date: data.fetchedAt },
  { name: 'Courses and prerequisites', date: dates.courses },
  { name: 'Programs', date: dates.programs },
]

/** The most recent of them. */
export const lastUpdated = UPDATED.map((u) => u.date).sort().at(-1)!
