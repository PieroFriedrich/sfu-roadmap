import { Graph, layout } from '@dagrejs/dagre'
import { BaseEdge, Controls, Handle, MarkerType, Position, ReactFlow } from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import '@xyflow/react/style.css'
import { useState } from 'react'
import './CourseGraph.css'
import type { Arrow, CourseGraph as CourseGraphData } from './lib/graph.ts'
import type { Course, Status } from './types.ts'

const WIDTH = 124
const HEIGHT = 66

const STATUS_NAMES: Record<Status, string> = {
  completed: 'Completed',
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
        title={course.title}
        aria-pressed={isSelected}
        onClick={() => data.onSelect(course.id)}
      >
        <strong>{course.id}</strong>
        <span>{STATUS_NAMES[status]}</span>
        {data.needsMore && <span className="more">+ more needed</span>}
      </button>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </>
  )
}

type Point = { x: number; y: number }
type RoutedEdge = Edge<{ points: Point[] }>

/** A smooth line through the given points, always passing them straight down. */
function RoutedArrow({ data, markerEnd, style }: EdgeProps<RoutedEdge>) {
  const [start, ...rest] = data?.points ?? []
  let from = start
  let path = `M${start.x},${start.y}`
  for (const to of rest) {
    const halfway = (from.y + to.y) / 2
    path += ` C${from.x},${halfway} ${to.x},${halfway} ${to.x},${to.y}`
    from = to
  }
  return <BaseEdge path={path} markerEnd={markerEnd} style={style} />
}

const nodeTypes = { course: CourseBox }
const edgeTypes = { routed: RoutedArrow }

const arrowId = (arrow: Arrow) => `${arrow.from}>${arrow.to}`

/** Where each box (its top-left corner) and arrow goes, with prerequisites above what they unlock. */
function arrange({ courses, arrows }: CourseGraphData) {
  const graph = new Graph()
  graph.setGraph({ rankdir: 'TB', nodesep: 18, edgesep: 12, ranksep: 64 })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const { id } of courses) graph.setNode(id, { width: WIDTH, height: HEIGHT })
  for (const { from, to } of arrows) graph.setEdge(from, to)
  layout(graph)
  const boxes = new Map<string, Point>(
    courses.map(({ id }) => {
      const { x, y } = graph.node(id) as Point
      return [id, { x: x - WIDTH / 2, y: y - HEIGHT / 2 }]
    }),
  )
  const lines = new Map<string, Point[]>(
    arrows.map((a) => {
      // From the bottom of one box to the top of the other. The layout's points in between avoid
      // boxes in the rows the arrow passes.
      const from = graph.node(a.from) as Point
      const to = graph.node(a.to) as Point
      const between = (graph.edge(a.from, a.to) as { points: Point[] }).points.slice(1, -1)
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
  const [{ boxes, lines }] = useState(() => arrange(graph))

  const touches = (a: { from: string; to: string }) => a.from === selected || a.to === selected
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

  const edges: RoutedEdge[] = graph.arrows.map((arrow) => {
    const isLit = touches(arrow)
    const color = isLit ? 'var(--available)' : 'var(--locked)'
    return {
      id: arrowId(arrow),
      type: 'routed',
      data: { points: lines.get(arrowId(arrow))! },
      source: arrow.from,
      target: arrow.to,
      markerEnd: { type: MarkerType.ArrowClosed, color },
      style: {
        stroke: color,
        strokeWidth: isLit ? 2.5 : 1.5,
        strokeDasharray: arrow.required ? undefined : '6 5',
        opacity: selected === null || isLit ? 1 : 0.15,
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
        fitViewOptions={{ padding: '16px' }}
        minZoom={0.2}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        zoomOnScroll={false}
        preventScrolling={false}
        onPaneClick={() => props.onSelect(null)}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
