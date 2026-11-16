import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { topology } from '@/lib/endpoints'
import type { TopologyEdge, TopologyGraph, TopologyStatus } from '@/lib/types'
import { Card, CardHeader, Badge, Button, LoadingPanel, ErrorPanel, EmptyState } from './ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from './ui/Table'
import { IconTopology, IconRefresh } from './icons'
import { useToast } from './ui/Toast'

const statusTone: Record<TopologyStatus, 'ok' | 'error' | 'neutral'> = {
  up: 'ok',
  down: 'error',
  unknown: 'neutral',
}

const sourceTone = { lldp: 'info', cdp: 'info', ip: 'neutral' } as const

interface NeighborRow {
  remote: string
  localPort: string
  remotePort: string
  source: TopologyEdge['source']
  status: TopologyStatus
  direction: 'out' | 'in'
  mgmtIp?: string
}

/**
 * Lists the neighbors of one host. If `graph` is supplied (e.g. from the
 * Topology page) neighbors are derived from it; otherwise the component fetches
 * the host's 1-hop subgraph itself and offers a Collect button. Used both on the
 * Topology page and as the device "Neighbors" tab.
 */
export function NeighborsView({
  host,
  graph,
  onFocus,
}: {
  host: string
  graph?: TopologyGraph
  onFocus?: (host: string) => void
}) {
  const toast = useToast()
  const qc = useQueryClient()
  const standalone = graph === undefined

  const subQ = useQuery({
    queryKey: ['topology', host, 1],
    queryFn: ({ signal }) => topology.graph({ host, depth: 1 }, signal),
    enabled: standalone,
  })

  const effectiveGraph: TopologyGraph = graph ?? subQ.data ?? { nodes: [], edges: [] }

  const collectM = useMutation({
    mutationFn: () => topology.collect({ hosts: [host], sources: ['lldp', 'ip'] }),
    onSuccess: (res) => {
      const r = res.per_host[0]
      if (r?.reachable) toast.success(`Collected ${r.edges ?? 0} edge(s) from ${host}`)
      else toast.error(r?.error || 'Host unreachable')
      qc.invalidateQueries({ queryKey: ['topology'] })
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const rows = useMemo<NeighborRow[]>(() => {
    const out: NeighborRow[] = []
    const mgmt = new Map(effectiveGraph.nodes.map((n) => [n.host, n.mgmt_ip]))
    for (const e of effectiveGraph.edges) {
      if (e.local_host === host) {
        out.push({
          remote: e.remote_host,
          localPort: e.local_port || '—',
          remotePort: e.remote_port || '—',
          source: e.source,
          status: e.status,
          direction: 'out',
          mgmtIp: e.remote_mgmt_ip || mgmt.get(e.remote_host) || undefined,
        })
      } else if (e.remote_host === host) {
        // The neighbor reported us: show it from our perspective (ports swapped).
        out.push({
          remote: e.local_host,
          localPort: e.remote_port || '—',
          remotePort: e.local_port || '—',
          source: e.source,
          status: e.status,
          direction: 'in',
          mgmtIp: mgmt.get(e.local_host) || undefined,
        })
      }
    }
    // De-duplicate identical neighbor/port/source triples (in+out overlap).
    const seen = new Set<string>()
    return out.filter((r) => {
      const k = `${r.remote}|${r.localPort}|${r.remotePort}|${r.source}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  }, [effectiveGraph, host])

  const title = `Neighbors of ${host}`

  const action = (
    <div className="flex items-center gap-2">
      {standalone && (
        <Button variant="ghost" size="sm" onClick={() => subQ.refetch()} loading={subQ.isFetching}>
          <IconRefresh className="h-4 w-4" />
          Reload
        </Button>
      )}
      <Button variant="secondary" size="sm" onClick={() => collectM.mutate()} loading={collectM.isPending}>
        <IconTopology className="h-4 w-4" />
        Collect now
      </Button>
    </div>
  )

  return (
    <Card>
      <CardHeader title={title} subtitle={`${rows.length} link(s)`} action={action} />
      {standalone && subQ.isLoading ? (
        <LoadingPanel label="Loading neighbors…" />
      ) : standalone && subQ.isError ? (
        <div className="p-4">
          <ErrorPanel message={(subQ.error as Error).message} />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No neighbors recorded"
          description="Press “Collect now” to poll this device for LLDP / IP neighbors."
          icon={<IconTopology className="h-8 w-8" />}
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Neighbor</TH>
              <TH>Local port</TH>
              <TH>Remote port</TH>
              <TH>Source</TH>
              <TH>Status</TH>
              <TH>Mgmt IP</TH>
            </tr>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR key={i}>
                <TD className="font-mono text-slate-100">
                  {onFocus ? (
                    <button className="link" onClick={() => onFocus(r.remote)}>
                      {r.remote}
                    </button>
                  ) : (
                    r.remote
                  )}
                </TD>
                <TD className="font-mono text-slate-300">{r.localPort}</TD>
                <TD className="font-mono text-slate-400">{r.remotePort}</TD>
                <TD>
                  <Badge tone={sourceTone[r.source]}>{r.source}</Badge>
                </TD>
                <TD>
                  <Badge tone={statusTone[r.status]}>{r.status}</Badge>
                </TD>
                <TD className="font-mono text-slate-400">{r.mgmtIp || '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  )
}
