import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { state as stateApi } from '@/lib/endpoints'
import type { DeviceState, StateSection } from '@/lib/types'
import { Button, Card, CardHeader, Badge, ErrorPanel, EmptyState } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { interfaceTone, formatTimestamp } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { IconRefresh } from '@/components/icons'

const SECTIONS: { key: StateSection; label: string }[] = [
  { key: 'facts', label: 'Facts' },
  { key: 'interfaces', label: 'Interfaces' },
  { key: 'lldp', label: 'LLDP' },
  { key: 'mac', label: 'MAC' },
  { key: 'arp', label: 'ARP' },
  { key: 'routes', label: 'Routes' },
]

export function OperationalState({ host }: { host: string }) {
  const toast = useToast()
  const [selected, setSelected] = useState<Set<StateSection>>(new Set(['facts', 'interfaces', 'lldp']))
  const [data, setData] = useState<DeviceState | null>(null)

  const run = useMutation({
    mutationFn: (force: boolean) =>
      stateApi.get({ host, states: [...selected] as StateSection[], force }),
    onSuccess: (res) => setData(res),
    onError: (e) => toast.error((e as Error).message),
  })

  const toggle = (key: StateSection) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Operational state"
          subtitle="Normalized facts collected from the device"
          action={
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => run.mutate(false)} loading={run.isPending} disabled={selected.size === 0}>
                Collect
              </Button>
              <Button variant="ghost" onClick={() => run.mutate(true)} disabled={run.isPending || selected.size === 0} title="Bypass cache">
                <IconRefresh className="h-4 w-4" />
                Force
              </Button>
            </div>
          }
        />
        <div className="flex flex-wrap gap-2 p-4">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => toggle(s.key)}
              className={
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors ' +
                (selected.has(s.key)
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-ink-600 text-slate-400 hover:text-slate-200')
              }
            >
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      {run.isError && <ErrorPanel message={(run.error as Error).message} />}

      {!data && !run.isPending && (
        <Card>
          <EmptyState title="No state collected yet" description="Choose sections and press Collect." />
        </Card>
      )}

      {data && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
            <Badge tone="info">{data.platform || data.vendor || 'unknown'}</Badge>
            <span>collected {formatTimestamp(data.collected_at)}</span>
            {data.sections?.map((s) => (
              <span key={s.type} className="text-slate-500">
                {s.type}
                {s.cached ? ' (cached)' : ''}
              </span>
            ))}
          </div>

          {data.errors?.map((err, i) => (
            <ErrorPanel key={i} title={`${err.type} error`} message={err.message} />
          ))}

          {data.facts && <FactsCard facts={data.facts} />}
          {data.interfaces && <InterfacesCard interfaces={data.interfaces} />}
          {data.lldp_neighbors && <LldpCard neighbors={data.lldp_neighbors} />}
          {data.mac_table && <MacCard entries={data.mac_table} />}
          {data.arp_table && <ArpCard entries={data.arp_table} />}
          {data.routes && <RoutesCard routes={data.routes} />}
        </div>
      )}
    </div>
  )
}

function FactsCard({ facts }: { facts: NonNullable<DeviceState['facts']> }) {
  const rows: [string, string][] = [
    ['Hostname', facts.hostname],
    ['Vendor', facts.vendor],
    ['Model', facts.model],
    ['Serial', facts.serial],
    ['OS version', facts.os_version],
    ['Uptime', facts.uptime],
  ]
  return (
    <Card>
      <CardHeader title="Facts" />
      <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
            <dd className="mt-0.5 font-mono text-sm text-slate-200">{v || '—'}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

function InterfacesCard({ interfaces }: { interfaces: NonNullable<DeviceState['interfaces']> }) {
  return (
    <Card>
      <CardHeader title={`Interfaces (${interfaces.length})`} />
      <Table>
        <THead>
          <tr>
            <TH>Name</TH>
            <TH>Admin</TH>
            <TH>Oper</TH>
            <TH>Description</TH>
            <TH>IPv4</TH>
            <TH>MTU</TH>
            <TH>Speed</TH>
          </tr>
        </THead>
        <TBody>
          {interfaces.map((i) => (
            <TR key={i.name}>
              <TD className="font-mono text-slate-100">{i.name}</TD>
              <TD><Badge tone={interfaceTone(i.admin_status)}>{i.admin_status || '—'}</Badge></TD>
              <TD><Badge tone={interfaceTone(i.oper_status)}>{i.oper_status || '—'}</Badge></TD>
              <TD className="max-w-xs truncate text-slate-400">{i.description || '—'}</TD>
              <TD className="font-mono text-xs text-slate-400">{i.ipv4?.join(', ') || '—'}</TD>
              <TD className="text-slate-400">{i.mtu || '—'}</TD>
              <TD className="text-slate-400">{i.speed_mbps ? `${i.speed_mbps} Mb` : '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function LldpCard({ neighbors }: { neighbors: NonNullable<DeviceState['lldp_neighbors']> }) {
  return (
    <Card>
      <CardHeader title={`LLDP neighbors (${neighbors.length})`} />
      <Table>
        <THead>
          <tr>
            <TH>Local port</TH>
            <TH>Remote system</TH>
            <TH>Remote port</TH>
            <TH>Mgmt IP</TH>
          </tr>
        </THead>
        <TBody>
          {neighbors.map((n, i) => (
            <TR key={i}>
              <TD className="font-mono text-slate-100">{n.local_port}</TD>
              <TD className="text-slate-200">{n.remote_system || '—'}</TD>
              <TD className="font-mono text-slate-400">{n.remote_port || '—'}</TD>
              <TD className="font-mono text-slate-400">{n.remote_mgmt_ip || '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function MacCard({ entries }: { entries: NonNullable<DeviceState['mac_table']> }) {
  return (
    <Card>
      <CardHeader title={`MAC table (${entries.length})`} />
      <Table>
        <THead>
          <tr><TH>MAC</TH><TH>VLAN</TH><TH>Interface</TH><TH>Type</TH></tr>
        </THead>
        <TBody>
          {entries.map((m, i) => (
            <TR key={i}>
              <TD className="font-mono text-slate-100">{m.mac}</TD>
              <TD className="text-slate-400">{m.vlan || '—'}</TD>
              <TD className="font-mono text-slate-400">{m.interface}</TD>
              <TD className="text-slate-400">{m.type || '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function ArpCard({ entries }: { entries: NonNullable<DeviceState['arp_table']> }) {
  return (
    <Card>
      <CardHeader title={`ARP table (${entries.length})`} />
      <Table>
        <THead>
          <tr><TH>IP</TH><TH>MAC</TH><TH>Interface</TH></tr>
        </THead>
        <TBody>
          {entries.map((a, i) => (
            <TR key={i}>
              <TD className="font-mono text-slate-100">{a.ip}</TD>
              <TD className="font-mono text-slate-400">{a.mac}</TD>
              <TD className="font-mono text-slate-400">{a.interface}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function RoutesCard({ routes }: { routes: NonNullable<DeviceState['routes']> }) {
  return (
    <Card>
      <CardHeader title={`Routes (${routes.length})`} />
      <Table>
        <THead>
          <tr><TH>Prefix</TH><TH>Next hop</TH><TH>Interface</TH><TH>Protocol</TH></tr>
        </THead>
        <TBody>
          {routes.map((r, i) => (
            <TR key={i}>
              <TD className="font-mono text-slate-100">{r.prefix}</TD>
              <TD className="font-mono text-slate-400">{r.next_hop || '—'}</TD>
              <TD className="font-mono text-slate-400">{r.interface || '—'}</TD>
              <TD className="text-slate-400">{r.protocol || '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}
