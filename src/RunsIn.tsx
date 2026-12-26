import { offerings } from './data/offerings.ts'
import { describePattern } from './lib/offerings.ts'

/** When a course tends to run, going by the terms SFU listed it in. */
export function RunsIn({ id }: { id: string }) {
  return <p className="note">{describePattern(id, offerings) ?? 'Terms not known.'}</p>
}
