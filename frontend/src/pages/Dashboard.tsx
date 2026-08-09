import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { containers, health, inventory } from '@/lib/endpoints'
import { PageHeader, Card, CardHeader, Badge, StatusDot, LoadingPanel, ErrorPanel } from '@/components/ui/primitives'
import { IconDiff, IconInventory, IconFeature, IconContainers } from '@/components/icons'
import { containerTone } from '@/lib/format'

export function Dashboard() {
  const healthQ = useQuery({ queryKey: ['health'], queryFn: ({ signal }) => health.extended(signal) })
  const invQ = useQuery({ queryKey: ['inventory', {}], queryFn: ({ signal }) => inventory.list({}, signal) })
  const contQ = useQuery({ queryKey: ['containers'], queryFn: ({ signal }) => containers.list(signal) })

  const containerList = Object.values(contQ.data ?? {})
  const runningContainers = containerList.filter((c) => c.status === 'running').length

  return (
    <div>
      <PageHeader title="Dashboard" description="Service health and orchestration overview for annet-oil." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="API status"
          value={healthQ.isLoading ? '…' : healthQ.isError ? 'down' : (healthQ.data?.status ?? '—')}
          tone={healthQ.isError ? 'error' : healthQ.data?.status === 'ok' ? 'ok' : 'warn'}
          hint={healthQ.data?.version ? `v${healthQ.data.version}` : undefined}
        />
        <StatTile
          label="Devices"
          value={invQ.isLoading ? '…' : String(invQ.data?.total ?? 0)}
          tone="info"
          hint="in inventory"
        />
        <StatTile
          label="Containers"
          value={contQ.isLoading ? '…' : `${runningContainers}/${containerList.length}`}
          tone={containerList.length && runningContainers === containerList.length ? 'ok' : 'warn'}
          hint="running"
        />
        <StatTile
          label="gnetcli"
          value={
            healthQ.isLoading
              ? '…'
              : healthQ.data?.gnetcli
                ? healthQ.data.gnetcli.running
                  ? 'up'
                  : 'down'
                : 'n/a'
          }
          tone={healthQ.data?.gnetcli?.running ? 'ok' : healthQ.data?.gnetcli ? 'error' : 'neutral'}
          hint={healthQ.data?.gnetcli?.status}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Containers" subtitle="Orchestrated annet backends" />
          <div className="p-2">
            {contQ.isLoading && <LoadingPanel />}
            {contQ.isError && <div className="p-4"><ErrorPanel message={(contQ.error as Error).message} /></div>}
            {contQ.data && containerList.length === 0 && (
              <p className="px-4 py-6 text-sm text-slate-500">No containers reported.</p>
            )}
            <ul className="divide-y divide-ink-800">
              {containerList.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 px-3 py-3">
                  <div className="flex items-center gap-3">
                    <StatusDot tone={containerTone(c.status)} />
                    <div>
                      <p className="font-mono text-sm text-slate-100">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.container_name || c.description || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.default && <Badge tone="info">default</Badge>}
                    <Badge tone={containerTone(c.status)}>{c.status || 'unknown'}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="space-y-2 p-4">
            <QuickLink to="/inventory" icon={<IconInventory className="h-5 w-5" />} title="Browse inventory" desc="Devices, state, checks" />
            <QuickLink to="/diff" icon={<IconDiff className="h-5 w-5" />} title="Calculate diff" desc="Preview & deploy config" />
            <QuickLink to="/featureset" icon={<IconFeature className="h-5 w-5" />} title="Feature set" desc="Platform capability lookup" />
            <QuickLink to="/containers" icon={<IconContainers className="h-5 w-5" />} title="Containers" desc="Backend status" />
          </div>
        </Card>
      </div>
    </div>
  )
}

function StatTile({
  label,
  value,
  tone,
  hint,
}: {
  label: string
  value: string
  tone: 'ok' | 'warn' | 'error' | 'info' | 'neutral'
  hint?: string
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
        <StatusDot tone={tone} />
      </div>
      <p className="mt-2 text-2xl font-semibold text-slate-50">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </Card>
  )
}

function QuickLink({ to, icon, title, desc }: { to: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-lg border border-ink-700/60 bg-ink-850/50 px-3 py-2.5 transition-colors hover:border-accent/40 hover:bg-ink-800"
    >
      <span className="text-accent">{icon}</span>
      <span>
        <span className="block text-sm font-medium text-slate-100">{title}</span>
        <span className="block text-xs text-slate-500">{desc}</span>
      </span>
    </Link>
  )
}
