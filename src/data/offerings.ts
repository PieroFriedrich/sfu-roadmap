import { isGone } from '../lib/offerings.ts'
import { STATUS_NAMES } from '../types.ts'
import type { Offerings, Status } from '../types.ts'
import data from './offerings.json'

// As with courses.ts, offerings.test.ts checks the real shape.
export const offerings: Offerings = data

/** Whether SFU has stopped listing a course. */
export const hasEnded = (id: string) => isGone(id, offerings)

/** The words shown for a course's status. Nobody can take a course SFU doesn't list. */
export function statusName(id: string, status: Status): string {
  return status !== 'completed' && hasEnded(id) ? 'Not listed' : STATUS_NAMES[status]
}
