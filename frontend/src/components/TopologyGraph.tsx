import { useMemo } from 'react'
import type { TopologyGraph, TopologyStatus } from '@/lib/types'

interface Props {
  graph: TopologyGraph
  focus?: string
  selected?: string
  onSelect?: (host: string) => void
}

interface Placed {
  host: string
  status: TopologyStatus
  x: number
  y: number
}

const NODE_COLOR: Record<TopologyStatus, string> = {
  up: '#34d399', // emerald-400
  down: '#fb7185', // rose-400
  unknown: '#94a3b8', // slate-400
}

const EDGE_COLOR: Record<TopologyStatus, string> = {
  up: '#334155',
  down: '#7f1d1d',
  unknown: '#1f2937',
}

const W = 640
const H = 420

/**
 * Deterministic SVG rendering of a topology graph. The centre node is the
 * selected host (falling back to the focus, then the first node); its direct
 * neighbours are placed on an inner ring and everything else on an outer ring.
 * No external graph library — layout is pure geometry so it is stable and SSR-safe.
 */
export function TopologyGraphView({ graph, focus, selected, onSelect }: Props) {
  const layout = useMemo(() => computeLayout(graph, selected ?? focus), [graph, selected, focus])

  return (
    <div className="overflow-x-auto p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto w-full max-w-3xl">
        {/* Edges */}
        {layout.edges.map((e, i) => (
          <g key={i}>
            <line
              x1={e.a.x}
              y1={e.a.y}
              x2={e.b.x}
              y2={e.b.y}
              stroke={EDGE_COLOR[e.status]}
              strokeWidth={e.status === 'down' ? 1.2 : 1.6}
              strokeDasharray={e.status === 'down' ? '4 3' : undefined}
            />
          </g>
        ))}

        {/* Nodes */}
        {layout.nodes.map((n) => {
          const isCentre = n.host === layout.centre
          const r = isCentre ? 13 : 9
          return (
            <g
              key={n.host}
              transform={`translate(${n.x}, ${n.y})`}
              className="cursor-pointer"
              onClick={() => onSelect?.(n.host)}
            >
              <circle
                r={r + 5}
                fill={isCentre ? NODE_COLOR[n.status] : 'transparent'}
                fillOpacity={isCentre ? 0.12 : 0}
                stroke={n.host === selected ? '#22d3ee' : 'transparent'}
                strokeWidth={2}
              />
              <circle r={r} fill={NODE_COLOR[n.status]} fillOpacity={0.9} stroke="#0b0f19" strokeWidth={2} />
              <text
                x={0}
                y={r + 14}
                textAnchor="middle"
                className="fill-slate-300 font-mono"
                style={{ fontSize: 11 }}
              >
                {shorten(n.host)}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
        <Legend color={NODE_COLOR.up} label="up" />
        <Legend color={NODE_COLOR.down} label="down" />
        <Legend color={NODE_COLOR.unknown} label="unknown (neighbor only)" />
        <span className="text-slate-500">— dashed link = down</span>
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}

function shorten(host: string): string {
  // Trim the domain for readability, keep the leading label.
  const short = host.split('.')[0]
  return short.length > 16 ? short.slice(0, 15) + '…' : short
}

function computeLayout(graph: TopologyGraph, centreHint?: string) {
  const statusByHost = new Map<string, TopologyStatus>()
  for (const n of graph.nodes) statusByHost.set(n.host, n.status)

  // Undirected adjacency.
  const adj = new Map<string, Set<string>>()
  const link = (a: string, b: string) => {
    if (!a || !b || a === b) return
    if (!adj.has(a)) adj.set(a, new Set())
    adj.get(a)!.add(b)
  }
  for (const e of graph.edges) {
    link(e.local_host, e.remote_host)
    link(e.remote_host, e.local_host)
  }

  const hosts = graph.nodes.map((n) => n.host)
  const centre = centreHint && statusByHost.has(centreHint) ? centreHint : hosts[0]

  const cx = W / 2
  const cy = H / 2
  const placed = new Map<string, Placed>()
  const put = (host: string, x: number, y: number) =>
    placed.set(host, { host, status: statusByHost.get(host) ?? 'unknown', x, y })

  if (!centre) {
    return { nodes: [], edges: [], centre: undefined as string | undefined }
  }

  put(centre, cx, cy)

  const neighbors = [...(adj.get(centre) ?? [])].filter((h) => statusByHost.has(h))
  const others = hosts.filter((h) => h !== centre && !neighbors.includes(h))

  ring(neighbors, cx, cy, 130, put)
  ring(others, cx, cy, 190, put)

  const nodes = [...placed.values()]
  const edges = graph.edges
    .map((e) => {
      const a = placed.get(e.local_host)
      const b = placed.get(e.remote_host)
      if (!a || !b) return null
      return { a, b, status: e.status }
    })
    .filter((x): x is { a: Placed; b: Placed; status: TopologyStatus } => x !== null)

  return { nodes, edges, centre }
}

function ring(
  hosts: string[],
  cx: number,
  cy: number,
  radius: number,
  put: (host: string, x: number, y: number) => void,
) {
  const n = hosts.length
  if (n === 0) return
  // Start at the top and spread evenly; add a small offset so outer/inner rings
  // don't line up radially.
  const offset = radius > 160 ? Math.PI / n : -Math.PI / 2
  hosts.forEach((host, i) => {
    const angle = radius > 160 ? offset + (i / n) * Math.PI * 2 : -Math.PI / 2 + (i / n) * Math.PI * 2
    put(host, cx + radius * Math.cos(angle), cy + radius * Math.sin(angle))
  })
}
