import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { inventory } from '@/lib/endpoints'
import { PageHeader, Badge, Card, Field, Select } from '@/components/ui/primitives'
import { Tabs } from '@/components/ui/Tabs'
import { DiffDeployPanel } from '@/components/DiffDeployPanel'
import { deviceAliases } from '@/lib/format'
import { OperationalState } from './device/OperationalState'
import { ExecCommands } from './device/ExecCommands'
import { ConfigTab } from './device/ConfigTab'
import { CheckTab } from './device/CheckTab'
import { StoredDiffs } from './device/StoredDiffs'
import { NeighborsView } from '@/components/NeighborsView'

const TABS = [
  { key: 'state', label: 'Operational State' },
  { key: 'config', label: 'Configuration' },
  { key: 'neighbors', label: 'Neighbors' },
  { key: 'diff', label: 'Diff → Deploy' },
  { key: 'archive', label: 'Stored Diffs' },
  { key: 'exec', label: 'Exec Commands' },
  { key: 'check', label: 'Check' },
]

export function DeviceDetail() {
  const { hostname = '' } = useParams()
  const host = decodeURIComponent(hostname)
  const [searchParams, setSearchParams] = useSearchParams()
  const active = searchParams.get('tab') ?? 'state'
  const setActive = (key: string) => setSearchParams({ tab: key }, { replace: true })

  // Enrich the header from inventory (best-effort; page works without it).
  const { data } = useQuery({
    queryKey: ['inventory', {}],
    queryFn: ({ signal }) => inventory.list({}, signal),
  })
  const device = useMemo(() => data?.devices.find((d) => d.hostname === host), [data, host])
  const aliases = useMemo(() => (device ? deviceAliases(device) : []), [device])

  // Which name to target diff/deploy with — the hostname or one of its aliases.
  const [target, setTarget] = useState(host)
  useEffect(() => setTarget(host), [host])

  return (
    <div>
      <div className="mb-2 text-sm">
        <Link to="/inventory" className="link">← Inventory</Link>
      </div>
      <PageHeader
        title={<span className="font-mono">{host}</span>}
        description={
          device ? (
            <span className="flex flex-wrap items-center gap-2">
              {device.ip && <span className="font-mono text-slate-400">{device.ip}</span>}
              {device.vendor && <Badge tone="neutral">{device.vendor}</Badge>}
              {device.platform && <Badge tone="info">{device.platform}</Badge>}
              {aliases.map((a) => (
                <Badge key={a} tone="neutral">alias: {a}</Badge>
              ))}
              {device.description && <span className="text-slate-500">{device.description}</span>}
            </span>
          ) : (
            'Device'
          )
        }
      />

      <div className="mb-5">
        <Tabs items={TABS} active={active} onChange={setActive} />
      </div>

      {active === 'state' && <OperationalState host={host} />}
      {active === 'config' && <ConfigTab host={host} />}
      {active === 'neighbors' && <NeighborsView host={host} />}
      {active === 'diff' && (
        <div className="space-y-4">
          {aliases.length > 0 && (
            <Card className="p-4">
              <Field label="Target name" hint="Run diff/deploy against the hostname or one of its aliases.">
                <Select value={target} onChange={(e) => setTarget(e.target.value)} className="sm:max-w-sm">
                  <option value={host}>{host} (hostname)</option>
                  {aliases.map((a) => (
                    <option key={a} value={a}>{a} (alias)</option>
                  ))}
                </Select>
              </Field>
            </Card>
          )}
          <DiffDeployPanel request={{ filters: [target] }} targetSummary={target} />
        </div>
      )}
      {active === 'archive' && (
        <StoredDiffs host={host} matchHosts={[host, device?.ip, ...aliases].filter((s): s is string => Boolean(s))} />
      )}
      {active === 'exec' && <ExecCommands host={host} vendor={device?.vendor} />}
      {active === 'check' && <CheckTab host={host} />}
    </div>
  )
}
