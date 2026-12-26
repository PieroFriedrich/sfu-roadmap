/** Which courses to count, and how many units are needed. */
type UnitsFilter = {
  units: number
  minLevel?: number
  subjects?: string[]
  of?: string[]
  exclude?: string[]
}

/** How many units a course is worth, or 0 when unknown. */
export type UnitsOf = (id: string) => number

/** The number in a course ID, so 105 for "CMPT 105W". */
export const levelOf = (id: string) => parseInt(id.split(' ')[1])

/** Whether a course passes every filter given. */
export function countsToward(rule: UnitsFilter, id: string): boolean {
  const [subject] = id.split(' ')
  return (
    (rule.minLevel === undefined || levelOf(id) >= rule.minLevel) &&
    (rule.subjects?.includes(subject) ?? true) &&
    (rule.of?.includes(id) ?? true) &&
    !rule.exclude?.includes(id)
  )
}

/** Units from the courses that count. A course given twice counts once. */
export function countUnits(rule: UnitsFilter, ids: Iterable<string>, unitsOf: UnitsOf): number {
  return [...new Set(ids)]
    .filter((id) => countsToward(rule, id))
    .reduce((sum, id) => sum + unitsOf(id), 0)
}

/** Such as "upper division CMPT units". */
export function describeUnits(rule: UnitsFilter): string {
  const level = !rule.minLevel ? '' : rule.minLevel === 300 ? 'upper division' : `${rule.minLevel}-level or higher`
  return [level, rule.subjects?.join(' or '), 'units'].filter(Boolean).join(' ')
}
