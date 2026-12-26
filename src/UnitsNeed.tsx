import { unitsOf } from './data/programs.ts'
import { passedCourses } from './lib/prereqs.ts'
import { countUnits, describeUnits } from './lib/units.ts'
import type { Roadmap } from './lib/useRoadmap.ts'
import type { UnitsRequirement } from './types.ts'

/** Units needed before a course, counted from your grades unless you say you have them. */
export function UnitsNeed({ need, roadmap }: { need: UnitsRequirement; roadmap: Roadmap }) {
  const have = countUnits(need, passedCourses(roadmap.grades), unitsOf)
  const isEnough = have >= need.units
  const isTicked = roadmap.otherMet.has(need.tick)
  const met = isEnough || isTicked

  return (
    <div className="units-need">
      <span className={met ? 'met' : undefined}>
        <span aria-hidden="true">{met ? '✓' : '○'}</span>{' '}
        {met ? need.units : `${have} of ${need.units}`} {describeUnits(need)}
        {met && <span className="hidden"> (met)</span>}
      </span>
      {!isEnough && (
        <label className="check note">
          <input type="checkbox" checked={isTicked} onChange={() => roadmap.toggleOther(need.tick)} />
          I have these, counting transfer credit and courses not listed here
        </label>
      )}
    </div>
  )
}
