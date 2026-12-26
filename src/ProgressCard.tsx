import type { GroupStatus } from './lib/programs.ts'

/** The circle is open at the bottom: it starts at the lower left and turns 270 degrees. */
const TURN = 270
const GAP = 14

/** One arc per group, as long as its share of the requirements, filled as you complete it. */
function Circle({ groups, met, total }: { groups: GroupStatus[]; met: number; total: number }) {
  const free = TURN - GAP * (groups.length - 1)
  const lengths = groups.map((g) => (free * g.items.length) / total)
  const startOf = (i: number) => lengths.slice(0, i).reduce((sum, l) => sum + l + GAP, 0)
  const arc = (start: number, length: number) => ({
    cx: 60,
    cy: 60,
    r: 52,
    pathLength: 360,
    strokeDasharray: `${length} 360`,
    strokeDashoffset: -start,
    transform: 'rotate(135 60 60)',
  })
  return (
    <svg className="circle" viewBox="0 0 120 120" role="img" aria-label={`${met} of ${total} met`}>
      {groups.map((g, i) => (
        <g key={g.id}>
          <circle className="track" {...arc(startOf(i), lengths[i])} />
          {g.share > 0 && <circle className="fill" {...arc(startOf(i), lengths[i] * g.share)} />}
        </g>
      ))}
      <text className="number" x="60" y="64">
        {met}
      </text>
      <text x="60" y="82">
        of {total} met
      </text>
    </svg>
  )
}

/** How much of your program is done. */
export function ProgressCard(props: {
  groups: GroupStatus[]
  /** Whether to link to the Requirements tab. */
  isLink?: boolean
}) {
  const { groups } = props
  const met = groups.reduce((sum, g) => sum + g.met, 0)
  const total = groups.reduce((sum, g) => sum + g.items.length, 0)
  return (
    <section className="progress" aria-label="Progress">
      <Circle groups={groups} met={met} total={total} />
      <div>
        <p className="title">
          {props.isLink ? <a href="#requirements">Requirements met</a> : 'Requirements met'}
        </p>
        <dl>
          {groups.map((g) => (
            <div key={g.id}>
              <dt>{g.name}</dt>
              <dd>
                {g.met}/{g.items.length}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
