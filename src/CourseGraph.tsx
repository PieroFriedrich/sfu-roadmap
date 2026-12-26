import { Graph, layout } from '@dagrejs/dagre'
import { Background, BaseEdge, Controls, Handle, Position, ReactFlow } from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import '@xyflow/react/style.css'
import { useState } from 'react'
import './CourseGraph.css'
import { simplify } from './lib/graph.ts'
import type { Arrow, CourseGraph as CourseGraphData } from './lib/graph.ts'
import type { Course, Status } from './types.ts'

const WIDTH = 140
const HEIGHT = 62
const GAP = 20

const STATUS_NAMES: Record<Status, string> = {
  completed: '✓ Completed',
  available: 'Available',
  locked: 'Locked',
}

type CourseNode = Node<{
  course: Course
  status: Status
  needsMore: boolean
  isSelected: boolean
  isFaded: boolean
  onSelect: (id: string) => void
}>

function CourseBox({ data }: NodeProps<CourseNode>) {
  const { course, status, isSelected } = data
  return (
    <>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <button
        type="button"
        className={`box ${status}${isSelected ? ' selected' : ''}${data.isFaded ? ' faded' : ''}`}
        title={data.needsMore ? `${course.title} (also needs more than courses)` : course.title}
        aria-pressed={isSelected}
        onClick={() => data.onSelect(course.id)}
      >
        <strong>{course.id}</strong>
        <span>
          {STATUS_NAMES[status]}
          {data.needsMore && ' + more'}
        </span>
      </button>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </>
  )
}

type Point = { x: number; y: number }
type RoutedEdge = Edge<{ points: Point[] }>

/** A smooth line through the given points, always passing them straight down. */
function RoutedArrow({ data, style }: EdgeProps<RoutedEdge>) {
  const [start, ...rest] = data?.points ?? []
  let from = start
  let path = `M${start.x},${start.y}`
  for (const to of rest) {
    const halfway = (from.y + to.y) / 2
    path += ` C${from.x},${halfway} ${to.x},${halfway} ${to.x},${to.y}`
    from = to
  }
  return <BaseEdge path={path} style={style} />
}

/** Small enough to fit more courses, but still readable. Drag to see the rest. */
const MIN_ZOOM = 0.6

/** Space to leave free, so the card on the side doesn't cover courses. Matches App.css. */
function roomAround() {
  const hasSideCard = window.matchMedia('(min-width: 1200px)').matches
  return { top: '24px', bottom: '24px', left: hasSideCard ? '64px' : '16px', right: hasSideCard ? '372px' : '16px' } as const
}

const nodeTypes = { course: CourseBox }
const edgeTypes = { routed: RoutedArrow }

const arrowId = (arrow: Arrow) => `${arrow.from}>${arrow.to}`

/**
 * Where each box (its top-left corner) and arrow goes, with prerequisites above what they unlock.
 * Courses without arrows go in rows of their own underneath, so they don't push the rest apart.
 */
function arrange({ courses, arrows }: CourseGraphData) {
  const linked = new Set(arrows.flatMap((a) => [a.from, a.to]))
  const alone = courses.filter((c) => !linked.has(c.id))
  const graph = new Graph()
  graph.setGraph({ rankdir: 'TB', nodesep: GAP, edgesep: 16, ranksep: 84 })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const id of linked) graph.setNode(id, { width: WIDTH, height: HEIGHT })
  for (const { from, to } of arrows) graph.setEdge(from, to)
  layout(graph)
  const boxes = new Map<string, Point>(
    [...linked].map((id) => {
      const { x, y } = graph.node(id) as Point
      return [id, { x: x - WIDTH / 2, y: y - HEIGHT / 2 }]
    }),
  )
  const { width = 0, height = 0 } = graph.graph() as { width?: number; height?: number }
  const perRow = Math.max(4, Math.floor((width + GAP) / (WIDTH + GAP)))
  alone.forEach(({ id }, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, alone.length - row * perRow)
    const left = (width - inRow * (WIDTH + GAP) + GAP) / 2
    const top = linked.size > 0 ? height + GAP * 2 : 0
    boxes.set(id, { x: left + (i % perRow) * (WIDTH + GAP), y: top + row * (HEIGHT + GAP) })
  })
  const rows = new Set([...linked].map((id) => (graph.node(id) as Point).y))
  const lines = new Map<string, Point[]>(
    arrows.map((a) => {
      // From the bottom of one box to the top of the other. In each row it passes, the layout
      // leaves a free spot, which the line goes straight down through.
      const from = graph.node(a.from) as Point
      const to = graph.node(a.to) as Point
      const between = (graph.edge(a.from, a.to) as { points: Point[] }).points
        .slice(1, -1)
        .filter((p) => rows.has(p.y))
        .flatMap(({ x, y }) => [
          { x, y: y - HEIGHT / 2 },
          { x, y: y + HEIGHT / 2 },
        ])
      const start = { x: from.x, y: from.y + HEIGHT / 2 }
      const end = { x: to.x, y: to.y - HEIGHT / 2 }
      return [arrowId(a), [start, ...between, end]]
    }),
  )
  return { boxes, lines }
}

/**
 * Boxes are placed once, so they stay put as you enter grades. Give this a new `key` when the
 * courses change.
 */
export default function CourseGraph(props: {
  graph: CourseGraphData
  statusOf: (course: Course) => Status
  /** Whether a course has requirements that aren't courses and aren't ticked off. */
  needsMore: (course: Course) => boolean
  selected: string | null
  onSelect: (id: string | null) => void
}) {
  const { graph, selected } = props
  const [arrows] = useState(() => simplify(graph.arrows))
  const [{ boxes, lines }] = useState(() => arrange({ courses: graph.courses, arrows }))

  const touches = (a: { from: string; to: string }) => a.from === selected || a.to === selected
  // Includes the arrows left out of the picture, so nothing a course needs is faded.
  const near = new Set(graph.arrows.filter(touches).flatMap((a) => [a.from, a.to]))

  const nodes: CourseNode[] = graph.courses.map((course) => ({
    id: course.id,
    type: 'course',
    position: boxes.get(course.id)!,
    width: WIDTH,
    height: HEIGHT,
    data: {
      course,
      status: props.statusOf(course),
      needsMore: props.needsMore(course),
      isSelected: course.id === selected,
      isFaded: selected !== null && course.id !== selected && !near.has(course.id),
      onSelect: (id) => props.onSelect(id === selected ? null : id),
    },
  }))

  const edges: RoutedEdge[] = arrows.map((arrow) => {
    const isLit = touches(arrow)
    return {
      id: arrowId(arrow),
      type: 'routed',
      data: { points: lines.get(arrowId(arrow))! },
      source: arrow.from,
      target: arrow.to,
      style: {
        stroke: isLit ? 'var(--available)' : 'var(--line)',
        strokeWidth: isLit ? 3.5 : 2.5,
        strokeDasharray: arrow.required ? undefined : '7 6',
        opacity: selected === null || isLit ? 1 : 0.25,
      },
    }
  })

  return (
    <div className="graph">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: roomAround(), minZoom: MIN_ZOOM, maxZoom: 1.1 }}
        minZoom={0.25}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        panOnScroll
        onPaneClick={() => props.onSelect(null)}
      >
        <Background gap={24} size={1.5} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
