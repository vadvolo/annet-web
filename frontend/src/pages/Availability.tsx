import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { report } from '@/lib/endpoints'
import type { ReportDevice, ReportDeviceFilter, TrendPoint } from '@/lib/types'
import {
  PageHeader,
  Card,
  CardHeader,
  Badge,
  Input,
  Select,
  Field,
  Button,
  LoadingPanel,
  ErrorPanel,
  EmptyState,
} from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { Modal } from '@/components/ui/Modal'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { formatTimestamp } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { copyText } from '@/lib/clipboard'
import { CopyButton } from '@/components/ui/CopyButton'

const PAGE = 100
const pct = (n: number, d: number) => (d > 0 ? Math.round((100 * n) / d) : 0)
const fmtDur = (ms: number) => (ms >= 60000 ? `${Math.round(ms / 60000)} min` : `${Math.round(ms / 1000)} s`)
const devicePath = (hostname: string) => `/device/${encodeURIComponent(hostname)}`

export function Availability() {
  const [status, setStatus] = useState('problem')
  const [vendor, setVendor] = useState('')
  const [q, setQ] = useState('')
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<ReportDevice | null>(null)
  const [exporting, setExporting] = useState(false)

  const sum = useQuery({ queryKey: ['report-summary'], queryFn: ({ signal }) => report.summary(signal) })
  const trend = useQuery({ queryKey: ['report-trend', 7], queryFn: ({ signal }) => report.trend(7, signal) })

  const filter: ReportDeviceFilter = useMemo(
    () => ({ status, vendor: vendor || undefined, q: q.trim() || undefined, limit: PAGE, offset }),
    [status, vendor, q, offset],
  )
  const devices = useQuery({
    queryKey: ['report-devices', filter],
    queryFn: ({ signal }) => report.devices(filter, signal),
  })

  const onFilter = (fn: (v: string) => void) => (v: string) => {
    fn(v)
    setOffset(0)
  }

  // Export ALL devices matching the current filter (not just the visible page).
  const exportCsv = async () => {
    setExporting(true)
    try {
      const all = await report.devices({ status, vendor: vendor || undefined, q: q.trim() || undefined, limit: 0, offset: 0 })
      downloadCsv(toCsv(all.devices), `availability-${status || 'all'}.csv`)
    } catch {
      /* ignore — button re-enables */
    } finally {
      setExporting(false)
    }
  }

  if (sum.isLoading) {
    return (
      <Card>
        <LoadingPanel label="Loading report…" />
      </Card>
    )
  }
  if (sum.isError) {
    return (
      <div>
        <PageHeader title="Availability" />
        <Card>
          <div className="p-4">
            <ErrorPanel
              message={
                (sum.error as Error).message +
                ' — the report needs report.enabled and at least one completed sweep (result.json).'
              }
            />
          </div>
        </Card>
      </div>
    )
  }

  const s = sum.data!
  const d = devices.data
  const vendorOpts = s.vendors.map((v) => v.vendor)

  return (
    <div>
      <PageHeader
        title="Availability"
        description={
          <span>
            Last sweep: <b>{formatTimestamp(s.generated_at)}</b> · duration {fmtDur(s.duration_ms)} ·{' '}
            {s.total.toLocaleString()} devices
          </span>
        }
      />

      {/* KPI tiles */}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Reachable (network)" value={`${pct(s.reachable, s.total)}%`} sub={`${s.reachable.toLocaleString()} / ${s.total.toLocaleString()}`} tone="ok" />
        <StatTile label="Login OK" value={`${pct(s.login_ok, s.total)}%`} sub={`${s.login_ok.toLocaleString()} · ${s.login_failed.toLocaleString()} failed`} tone="info" />
        <StatTile label="Commands OK" value={`${pct(s.commands_ok, s.total)}%`} sub={s.commands_run ? `${s.commands_ok.toLocaleString()} · ${s.commands_failed.toLocaleString()} failed` : 'not collected'} tone="accent" />
        <StatTile label="Unreachable" value={s.unreachable.toLocaleString()} sub={`${pct(s.unreachable, s.total)}% of fleet`} tone="warn" />
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        {/* Trend */}
        <Card>
          <CardHeader title="Availability trend" subtitle="reachable % per sweep (7 days)" />
          <div className="p-4">
            {trend.isLoading ? (
              <LoadingPanel label="Loading trend…" />
            ) : (trend.data?.points.length ?? 0) < 2 ? (
              <p className="text-sm text-slate-500">
                The trend is building up — {trend.data?.points.length ?? 0} snapshot(s) so far. Each nightly sweep adds a point.
              </p>
            ) : (
              <Sparkline points={trend.data!.points} />
            )}
          </div>
        </Card>

        {/* Vendors */}
        <Card>
          <CardHeader title="By vendor" subtitle={`${s.vendors.length} vendors`} />
          <div className="max-h-72 overflow-auto p-4">
            <div className="space-y-2.5">
              {s.vendors.slice(0, 12).map((v) => (
                <VendorRow key={v.vendor} vendor={v.vendor} total={v.total} reachable={v.reachable} onClick={() => { setVendor(v.vendor); setStatus('all'); setOffset(0) }} />
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Devices */}
      <Card>
        <div className="border-b border-ink-700/70 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Status">
              <Select value={status} onChange={(e) => onFilter(setStatus)(e.target.value)}>
                <option value="problem">Problems</option>
                <option value="unreachable">Unreachable</option>
                <option value="login_failed">Login failed</option>
                <option value="command_failed">Commands failed</option>
                <option value="reachable">Reachable</option>
                <option value="all">All</option>
              </Select>
            </Field>
            <Field label="Vendor">
              <Select value={vendor} onChange={(e) => onFilter(setVendor)(e.target.value)}>
                <option value="">All</option>
                {vendorOpts.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Search">
              <Input value={q} onChange={(e) => onFilter(setQ)(e.target.value)} placeholder="hostname / IP…" />
            </Field>
            <div className="flex items-end gap-2">
              <Button variant="ghost" onClick={() => { setStatus('problem'); setVendor(''); setQ(''); setOffset(0) }}>
                Reset
              </Button>
              <Button variant="secondary" loading={exporting} onClick={exportCsv} disabled={!d || d.total === 0} title="Download all matching devices as CSV">
                Export CSV
              </Button>
            </div>
          </div>
        </div>

        {devices.isLoading && <LoadingPanel label="Loading devices…" />}
        {devices.isError && (
          <div className="p-4">
            <ErrorPanel message={(devices.error as Error).message} />
          </div>
        )}
        {d && d.devices.length === 0 && <EmptyState title="No devices" description="No devices match the filter." />}
        {d && d.devices.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <tr>
                    <TH>Hostname</TH>
                    <TH>IP</TH>
                    <TH>Vendor</TH>
                    <TH>Network</TH>
                    <TH>Login</TH>
                    <TH>Commands</TH>
                    <TH>Error</TH>
                    <TH>Actions</TH>
                  </tr>
                </THead>
                <TBody>
                  {d.devices.map((dev) => (
                    <TR key={dev.hostname + dev.ip} onClick={() => setSelected(dev)}>
                      <TD className="font-mono text-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          {dev.hostname}
                          <CopyButton value={dev.hostname} title="Copy hostname" />
                        </span>
                      </TD>
                      <TD className="font-mono text-slate-400">{dev.ip}</TD>
                      <TD className="text-slate-300">{dev.vendor || '—'}</TD>
                      <TD><Badge tone={dev.reachable ? 'ok' : 'error'}>{dev.reachable ? 'up' : 'down'}</Badge></TD>
                      <TD><LoginBadge login={dev.login} /></TD>
                      <TD>{dev.commands ? <Badge tone={cmdTone(dev.commands.status)}>{dev.commands.status}</Badge> : <span className="text-slate-600">—</span>}</TD>
                      <TD className="max-w-xs truncate text-xs text-rose-300/90">{dev.error?.message || dev.commands?.error || ''}</TD>
                      <TD>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <Link
                            to={devicePath(dev.hostname)}
                            className="rounded px-2 py-1 text-xs font-medium text-accent hover:bg-accent/10"
                            title="Open device page"
                          >
                            Open
                          </Link>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <div className="flex items-center justify-between border-t border-ink-800 px-4 py-2.5 text-xs text-slate-500">
              <span>
                {offset + 1}–{Math.min(offset + PAGE, d.total)} of {d.total.toLocaleString()}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>← Prev</Button>
                <Button size="sm" variant="ghost" disabled={offset + PAGE >= d.total} onClick={() => setOffset(offset + PAGE)}>Next →</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <DeviceModal device={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function StatTile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone: 'ok' | 'warn' | 'info' | 'accent' }) {
  const color = { ok: 'text-emerald-400', warn: 'text-amber-400', info: 'text-cyan-400', accent: 'text-accent' }[tone]
  return (
    <Card className="px-5 py-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${color}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  )
}

function VendorRow({ vendor, total, reachable, onClick }: { vendor: string; total: number; reachable: number; onClick: () => void }) {
  const p = pct(reachable, total)
  return (
    <button onClick={onClick} className="block w-full text-left">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-slate-200">{vendor}</span>
        <span className="text-slate-500 tabular-nums">{p}% · {total.toLocaleString()}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded bg-ink-700">
        <div className={`h-full rounded ${p >= 80 ? 'bg-emerald-500' : p >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${p}%` }} />
      </div>
    </button>
  )
}

function LoginBadge({ login }: { login: string }) {
  const tone = login === 'ok' ? 'ok' : login === 'failed' ? 'error' : 'neutral'
  return <Badge tone={tone}>{login}</Badge>
}
function cmdTone(status: string): 'ok' | 'error' | 'neutral' {
  return status === 'ok' ? 'ok' : status === 'failed' ? 'error' : 'neutral'
}

function Sparkline({ points }: { points: TrendPoint[] }) {
  const W = 480, H = 120, pad = 6
  const vals = points.map((p) => pct(p.reachable, p.total))
  const min = Math.max(0, Math.min(...vals) - 5)
  const max = Math.min(100, Math.max(...vals) + 5)
  const x = (i: number) => pad + (i * (W - 2 * pad)) / Math.max(1, points.length - 1)
  const y = (v: number) => H - pad - ((v - min) / Math.max(1, max - min)) * (H - 2 * pad)
  const line = vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(vals.length - 1).toFixed(1)},${H - pad} L${x(0).toFixed(1)},${H - pad} Z`
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" style={{ height: 120 }}>
        <path d={area} fill="rgba(34,211,238,.12)" />
        <path d={line} fill="none" stroke="#22d3ee" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <circle cx={x(vals.length - 1)} cy={y(vals[vals.length - 1])} r="3.5" fill="#22d3ee" />
      </svg>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>{formatTimestamp(points[0].generated_at)} · {vals[0]}%</span>
        <span className="text-cyan-300">now {vals[vals.length - 1]}%</span>
      </div>
    </div>
  )
}

function DeviceModal({ device, onClose }: { device: ReportDevice | null; onClose: () => void }) {
  const toast = useToast()
  const raw = useQuery({
    queryKey: ['report-raw', device?.hostname ?? ''],
    queryFn: ({ signal }) => report.raw(device!.hostname, signal),
    enabled: Boolean(device),
    retry: false,
  })
  return (
    <Modal
      open={Boolean(device)}
      onClose={onClose}
      className="max-w-3xl"
      title={
        device && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{device.hostname}</span>
            <Badge tone={device.reachable ? 'ok' : 'error'}>{device.reachable ? 'up' : 'down'}</Badge>
            <LoginBadge login={device.login} />
            {device.protocol && <Badge tone="info">{device.protocol}</Badge>}
          </span>
        )
      }
    >
      {device && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Link
              to={devicePath(device.hostname)}
              onClick={onClose}
              className="rounded-md border border-accent/40 px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/10"
            >
              Open device page →
            </Link>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyText(device.hostname)
                if (ok) toast.success(`Copied: ${device.hostname}`)
                else toast.error('Clipboard unavailable')
              }}
              className="rounded-md border border-ink-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-ink-700"
            >
              Copy hostname
            </button>
          </div>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 text-sm">
            <Row k="IP" v={device.ip} mono />
            <Row k="Vendor" v={device.vendor || '—'} />
            <Row k="Login user" v={device.login_user || '—'} mono />
            <Row k="Sweep" v={formatTimestamp(device.timestamp)} />
            <Row k="Ports" v={device.ports?.map((p) => `${p.port}${p.open ? '↑' : '↓'}`).join(' ') || '—'} mono />
            {device.error && <Row k="Error" v={`${device.error.type}: ${device.error.message}`} />}
          </dl>
          <div>
            <p className="mb-1 text-xs uppercase tracking-wide text-slate-500">Raw command output</p>
            {raw.isLoading && <LoadingPanel label="Loading…" />}
            {raw.isError && <p className="text-sm text-slate-500">No saved output for this device.</p>}
            {raw.data !== undefined && !raw.isLoading && !raw.isError && <CodeBlock content={raw.data} maxHeight="40vh" />}
          </div>
        </div>
      )}
    </Modal>
  )
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
      <dd className={'mt-0.5 text-slate-200' + (mono ? ' font-mono break-all' : '')}>{v}</dd>
    </div>
  )
}

function toCsv(rows: ReportDevice[]): string {
  const head = [
    'hostname', 'ip', 'vendor', 'protocol', 'reachable', 'login', 'login_user',
    'commands', 'error_type', 'error_message', 'timestamp', 'duration_ms',
  ]
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const lines = [head.join(',')]
  for (const d of rows) {
    lines.push([
      d.hostname, d.ip, d.vendor ?? '', d.protocol ?? '', d.reachable, d.login, d.login_user ?? '',
      d.commands?.status ?? '', d.error?.type ?? '', d.error?.message ?? d.commands?.error ?? '',
      d.timestamp, d.duration_ms,
    ].map(cell).join(','))
  }
  return lines.join('\n')
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
