import { GRADES } from './types.ts'
import type { Grade } from './types.ts'

export function GradeSelect(props: {
  id: string
  grade: Grade | undefined
  onChange: (id: string, grade: Grade | undefined) => void
}) {
  return (
    <select
      aria-label={`Grade in ${props.id}`}
      value={props.grade ?? ''}
      onChange={(e) => props.onChange(props.id, (e.target.value || undefined) as Grade | undefined)}
    >
      <option value="">No grade</option>
      {GRADES.map((g) => (
        <option key={g}>{g}</option>
      ))}
    </select>
  )
}
