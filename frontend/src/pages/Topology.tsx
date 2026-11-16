import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { topology } from '@/lib/endpoints'
import type { TopologyGraph, TopologySource, TopologyStatus } from '@/lib/types'
import {
  PageHeader,
  Card,
  CardHeader,
  Button,
  Input,
  Field,
  Badge,
  LoadingPanel,
  ErrorPanel,
  EmptyState,
} from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { TopologyGraphView } from '@/components/TopologyGraph'
import { NeighborsView } from '@/components/NeighborsView'
import { parseList, formatTimestamp } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { IconTopology, IconRefresh } from '@/components/icons'

const ALL_SOURCES: { key: TopologySource; label: string }[] = [
  { key: 'lldp', label: 'LLDP' },
  { key: 'cdp', label: 'CDP' },
  { key: 'ip', label: 'IP / ARP' },
]

const statusTone: Record<TopologyStatus, 'ok' | 'error' | 'neutral'> = {
  up: 'ok',
  down: 'error',
  unknown: 'neutral',
}

/**
 * Network topology explorer. Collects neighbor data (LLDP / CDP / IP-ARP) from
 * devices via `POST /topology/collect`, then renders the stored graph from
 * `GET /topology`. Pick a node to inspect its neighbors, or focus a host to
 * fetch just the subgraph within N hops.
 */
export function Topology() {
  const toast = useToast()
  const qc = useQueryClient()

  // Focus controls: the graph is only shown for a focused host (subgraph within
  // `depth`). focusInput is the draft text; focus is the applied host.
  const [focus, setFocus] = useState('')
  const [focusInput, setFocusInput] = useState('')
  const [depth, setDepth] = useState(1)

  // Collect form.
  const [hostsInput, setHostsInput] = useState('')
  const [sources, setSources] = useState<Set<TopologySource>>(new Set(['lldp', 'ip']))
  const [vendor, setVendor] = useState('')
  const [force, setForce] = useState(false)

  // Focus-only: we never fetch the whole topology (it is too large to render
  // usefully). The graph query runs only once a host is focused, returning just
  // the subgraph within `depth` hops.
  const graphQ = useQuery({
    queryKey: ['topology', focus, depth],
    queryFn: ({ signal }) => topology.graph({ host: focus, depth }, signal),
    enabled: Boolean(focus),
  })
  const graph: TopologyGraph = graphQ.data ?? { nodes: [], edges: [] }

  // The node currently selected for the neighbors panel (defaults to the focus).
  const [selected, setSelected] = useState<string | null>(null)
  const activeNode = selected ?? focus ?? null

  const collectM = useMutation({
    mutationFn: () =>
      topology.collect({
        hosts: parseList(hostsInput),
        sources: [...sources],
        ...(vendor.trim() ? { vendor: vendor.trim() } : {}),
        force,
      }),
    onSuccess: (res) => {
      toast.success(`Polled ${res.polled} host(s): ${res.up} up, ${res.down} down`)
      qc.invalidateQueries({ queryKey: ['topology'] })
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const toggleSource = (key: TopologySource) =>
    setSources((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const runCollect = () => {
    if (parseList(hostsInput).length === 0) {
      toast.error('Enter at least one host to collect')
      return
    }
    if (sources.size === 0) {
      toast.error('Select at least one source')
      return
    }
    collectM.mutate()
  }

  const counts = useMemo(() => {
    let up = 0
    let down = 0
    let unknown = 0
    for (const n of graph.nodes) {
      if (n.status === 'up') up++
      else if (n.status === 'down') down++
      else unknown++
    }
    return { up, down, unknown }
  }, [graph.nodes])

  const applyFocus = (host: string) => {
    setFocus(host)
    setFocusInput(host)
    setSelected(host || null)
  }

  return (
    <div>
      <PageHeader
        title="Topology"
        description="Discover and browse device neighbors (LLDP / CDP / IP) as a network graph."
        actions={
          <Button
            variant="ghost"
            onClick={() => graphQ.refetch()}
            loading={graphQ.isFetching}
            title="Reload the stored graph"
          >
            <IconRefresh className="h-4 w-4" />
            Reload
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left column: collect + focus controls */}
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Collect neighbors" subtitle="Poll devices and record their links" />
            <div className="space-y-4 p-4">
              <Field
                label="Hosts"
                hint="Hostnames or IPs to poll (space / comma separated)."
              >
                <Input
                  value={hostsInput}
                  onChange={(e) => setHostsInput(e.target.value)}
                  placeholder="core1.example.com core2.example.com"
                  className="font-mono"
                  spellCheck={false}
                  autoComplete="off"
                />
              </Field>

              <div>
                <span className="field-label">Sources</span>
                <div className="flex flex-wrap gap-2">
                  {ALL_SOURCES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => toggleSource(s.key)}
                      className={
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors ' +
                        (sources.has(s.key)
                          ? 'border-accent/40 bg-accent/10 text-accent'
                          : 'border-ink-600 text-slate-400 hover:text-slate-200')
                      }
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Vendor override" hint="Optional — skip inventory lookup.">
                  <Input
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    placeholder="huawei"
                    className="font-mono"
                    spellCheck={false}
                    autoComplete="off"
                  />
                </Field>
                <label className="flex cursor-pointer items-end gap-2 pb-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={force}
                    onChange={(e) => setForce(e.target.checked)}
                    className="h-4 w-4 accent-cyan-400"
                  />
                  Force (bypass cache)
                </label>
              </div>

              <Button
                variant="primary"
                onClick={runCollect}
                loading={collectM.isPending}
                className="w-full"
              >
                <IconTopology className="h-4 w-4" />
                Collect topology
              </Button>

              {collectM.data && (
                <div className="rounded-lg border border-ink-700 bg-ink-850 p-3 text-xs">
                  <div className="mb-2 flex items-center gap-2 text-slate-300">
                    <span>Polled {collectM.data.polled}</span>
                    <Badge tone="ok">{collectM.data.up} up</Badge>
                    <Badge tone="error">{collectM.data.down} down</Badge>
                  </div>
                  <ul className="space-y-1 font-mono">
                    {collectM.data.per_host.map((r) => (
                      <li key={r.host} className="flex items-center justify-between gap-2">
                        <span className="truncate text-slate-300">{r.host}</span>
                        {r.reachable ? (
                          <span className="text-emerald-400">{r.edges ?? 0} edges</span>
                        ) : (
                          <span className="truncate text-rose-400" title={r.error}>
                            {r.error || 'down'}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Focus" subtitle="Show the subgraph around one host" />
            <div className="space-y-3 p-4">
              <Field label="Host" hint="Enter a host to view its topology (the whole graph is not shown).">
                <div className="flex gap-2">
                  <Input
                    value={focusInput}
                    onChange={(e) => setFocusInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') applyFocus(focusInput.trim())
                    }}
                    placeholder="core1.example.com"
                    className="font-mono"
                    spellCheck={false}
                    autoComplete="off"
                  />
                  <Button variant="secondary" onClick={() => applyFocus(focusInput.trim())}>
                    Focus
                  </Button>
                </div>
              </Field>
              <Field label={`Depth: ${depth} hop(s)`} hint="How many hops out from the focused host.">
                <input
                  type="range"
                  min={0}
                  max={4}
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                  disabled={!focus}
                />
              </Field>
              {focus && (
                <Button size="sm" variant="ghost" onClick={() => { applyFocus(''); setFocusInput('') }}>
                  Clear focus
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Right column: graph + nodes + neighbors */}
        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardHeader
              title="Network graph"
              subtitle={
                focus
                  ? `${focus} · depth ${depth} · ${graph.nodes.length} node(s), ${graph.edges.length} link(s)`
                  : `${graph.nodes.length} node(s), ${graph.edges.length} link(s)`
              }
              action={
                <div className="flex items-center gap-2 text-xs">
                  <Badge tone="ok">{counts.up} up</Badge>
                  <Badge tone="error">{counts.down} down</Badge>
                  <Badge tone="neutral">{counts.unknown} unknown</Badge>
                </div>
              }
            />
            {!focus ? (
              <EmptyState
                title="Focus a host"
                description="Enter a host in the Focus panel to view its topology. The whole graph is not rendered."
                icon={<IconTopology className="h-8 w-8" />}
              />
            ) : graphQ.isLoading ? (
              <LoadingPanel label="Loading topology…" />
            ) : graphQ.isError ? (
              <div className="p-4">
                <ErrorPanel message={(graphQ.error as Error).message} />
              </div>
            ) : graph.nodes.length === 0 ? (
              <EmptyState
                title="No topology for this host"
                description="No neighbors recorded within this depth. Collect neighbors first, or widen the depth."
                icon={<IconTopology className="h-8 w-8" />}
              />
            ) : (
              <TopologyGraphView
                graph={graph}
                focus={focus || undefined}
                selected={activeNode || undefined}
                onSelect={(host) => setSelected(host)}
              />
            )}
          </Card>

          {graph.nodes.length > 0 && (
            <Card>
              <CardHeader title={`Nodes (${graph.nodes.length})`} subtitle="Select a node to inspect its neighbors" />
              <Table>
                <THead>
                  <tr>
                    <TH>Host</TH>
                    <TH>Status</TH>
                    <TH>Mgmt IP</TH>
                    <TH>Last seen</TH>
                    <TH className="text-right">Actions</TH>
                  </tr>
                </THead>
                <TBody>
                  {graph.nodes.map((n) => (
                    <TR
                      key={n.host}
                      onClick={() => setSelected(n.host)}
                      className={activeNode === n.host ? 'bg-accent/5' : undefined}
                    >
                      <TD className="font-mono text-slate-100">
                        <Link
                          to={`/device/${encodeURIComponent(n.host)}?tab=neighbors`}
                          className="link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {n.host}
                        </Link>
                      </TD>
                      <TD>
                        <Badge tone={statusTone[n.status]}>{n.status}</Badge>
                      </TD>
                      <TD className="font-mono text-slate-400">{n.mgmt_ip || '—'}</TD>
                      <TD className="text-slate-400">
                        {n.status === 'unknown' ? '—' : formatTimestamp(n.last_seen)}
                      </TD>
                      <TD className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation()
                            applyFocus(n.host)
                          }}
                        >
                          Focus
                        </Button>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
          )}

          {activeNode && (
            <NeighborsView host={activeNode} graph={graph} onFocus={applyFocus} />
          )}
        </div>
      </div>
    </div>
  )
}
