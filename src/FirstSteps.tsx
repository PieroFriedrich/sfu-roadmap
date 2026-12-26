import { highSchool } from './data/others.ts'
import type { Roadmap } from './lib/useRoadmap.ts'

/** What to do first, for someone who hasn't entered anything yet. */
export function FirstSteps(props: { roadmap: Roadmap; isOpen: boolean; onTick: () => void }) {
  const { otherMet, toggleOther, program } = props.roadmap
  return (
    <details className="first-steps" open={props.isOpen}>
      <summary>Start here</summary>
      <p className="note">See which SFU courses you can take next, and what is left to graduate.</p>
      <ol>
        <li>
          {program && <span className="met">✓ </span>}
          Choose your program.
        </li>
        <li>
          Tick the high school math you have:
          {highSchool.map((o) => (
            <label key={o} className="check note">
              <input
                type="checkbox"
                checked={otherMet.has(o)}
                onChange={() => {
                  toggleOther(o)
                  props.onTick()
                }}
              />
              {o}
            </label>
          ))}
        </li>
        <li>Select each course you have finished and enter your grade. New students can skip this.</li>
      </ol>
    </details>
  )
}
