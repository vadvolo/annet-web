import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { audit } from '@/lib/endpoints'
import type { AuditBucket, AuditStatsFilter, AuditTimeBucket } from '@/lib/types'
import {
  PageHeader,
  Button,
  Card,
  CardHeader,
  Input,
  Select,
  Field,
  LoadingPanel,
  ErrorPanel,
  EmptyState,
} from '@/components/ui/primitives'

const ACTIONS = ['gen', 'diff', 'patch', 'deploy', 'execute', 'check', 'state']
const SOURCES = ['api', 'cli', 'ssh', 'mcp']
const INTERVALS = ['hour', 'day', 'week', 'month'] as const

export function AuditDashboard() {
  const [action, setAction] = useState('')
  const [source, setSource] = useState('')
  const [success, setSuccess] = useState('') // '' | 'true' | 'false'
  const [actor, setActor] = useState('')
  const [device, setDevice] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [interval, setInterval] = useState<(typeof INTERVALS)[number]>('day')

  const filter: AuditStatsFilter = useMemo(
    () => ({
      action: action || undefined,
      source: source || undefined,
      success: success === '' ? undefined : success === 'true',
      actor: actor.trim() || undefined,
      device: device.trim() || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      interval,
      top: 15,
    }),
    [action, source, success, actor, device, fromDate, toDate, interval],
  )

  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['audit-stats', filter],
    queryFn: ({ signal }) => audit.stats(filter, signal),
  })

  const hasFilters = Boolean(action || source || success || actor || device || fromDate || toDate)
  const resetFilters = () => {
    setAction('')
    setSource('')
    setSuccess('')
    setActor('')
    setDevice('')
    setFromDate('')
    setToDate('')
  }

  const s = data?.summary
  const successRate = s && s.total > 0 ? (s.success / s.total) * 100 : 0

  return (
    <div>
      <PageHeader
        title="Audit Dashboard"
        description={
          isLoading
            ? 'Loading…'
            : s
              ? `${fmtInt(s.total)} events${isFetching ? ' · updating…' : ''}`
              : 'Aggregated audit statistics'
        }
      />

      {/* Filters */}
      <Card className="mb-4 p-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Action">
            <Select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
          </Field>
          <Field label="Source">
            <Select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">All sources</option>
              {SOURCES.map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={success} onChange={(e) => setSuccess(e.target.value)}>
              <option value="">All</option>
              <option value="true">Success</option>
              <option value="false">Failed</option>
            </Select>
          </Field>
          <Field label="Interval">
            <Select value={interval} onChange={(e) => setInterval(e.target.value as (typeof INTERVALS)[number])}>
              {INTERVALS.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </Select>
          </Field>
          <Field label="Actor">
            <Input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="user…" />
          </Field>
          <Field label="Device">
            <Input value={device} onChange={(e) => setDevice(e.target.value)} placeholder="hostname / IP…" />
          </Field>
          <Field label="From">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </Field>
        </div>
        {hasFilters && (
          <div className="mt-3">
            <Button variant="ghost" size="sm" onClick={resetFilters}>Reset filters</Button>
          </div>
        )}
      </Card>

      {isLoading && (
        <Card><LoadingPanel label="Aggregating audit events…" /></Card>
      )}
      {isError && (
        <Card>
          <div className="p-4">
            <ErrorPanel
              message={
                (error as Error).message +
                ' — the audit dashboard requires audit.enabled and a reachable PostgreSQL.'
              }
            />
          </div>
        </Card>
      )}

      {data && s && (
        <>
          {/* Summary tiles */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Total events" value={fmtInt(s.total)} tone="info" />
            <StatTile label="Success rate" value={`${successRate.toFixed(1)}%`} tone={successRate >= 90 ? 'ok' : successRate >= 70 ? 'warn' : 'error'} hint={`${fmtInt(s.success)} ok`} />
            <StatTile label="Failures" value={fmtInt(s.failure)} tone={s.failure === 0 ? 'ok' : 'error'} hint={s.total > 0 ? `${((s.failure / s.total) * 100).toFixed(1)}%` : undefined} />
            <StatTile label="Avg duration (ok)" value={fmtDuration(s.avg_duration_success_ms)} tone="neutral" hint={`${fmtDuration(s.avg_duration_ms)} incl. failed`} />
          </div>

          {/* Timeline */}
          <Card className="mt-6">
            <CardHeader title="Activity over time" subtitle={`per ${data.interval} · success vs failed`} />
            <div className="p-4">
              {data.timeline.length === 0 ? (
                <EmptyState title="No activity" description="No events in the selected range." />
              ) : (
                <Timeline data={data.timeline} interval={data.interval} />
              )}
            </div>
          </Card>

          {/* Breakdown cards */}
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <BarCard title="By vendor" subtitle="derived from inventory" buckets={data.by_vendor} />
            <BarCard title="By action" buckets={data.by_action} mono />
            <BarCard title="Top commands" buckets={data.by_command} mono />
            <BarCard title="By source" buckets={data.by_source} />
            <BarCard title="By actor" buckets={data.by_actor} />
            <BarCard title="Error types" subtitle="failures by error type" buckets={data.by_error_type} mono />
          </div>
        </>
      )}
    </div>
  )
}

/* ---------- small presentational pieces (theme-consistent, no chart lib) ---- */

type Tone = 'ok' | 'warn' | 'error' | 'neutral' | 'info'
const toneText: Record<Tone, string> = {
  ok: 'text-emerald-400',
  warn: 'text-amber-400',
  error: 'text-rose-400',
  info: 'text-cyan-400',
  neutral: 'text-slate-200',
}

function StatTile({ label, value, tone, hint }: { label: string; value: string; tone: Tone; hint?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${toneText[tone]}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </Card>
  )
}

function BarCard({
  title,
  subtitle,
  buckets,
  mono,
}: {
  title: string
  subtitle?: string
  buckets: AuditBucket[]
  mono?: boolean
}) {
  const max = buckets.reduce((m, b) => Math.max(m, b.count), 0)
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      <div className="p-4">
        {buckets.length === 0 ? (
          <EmptyState title="No data" />
        ) : (
          <ul className="space-y-2.5">
            {buckets.map((b) => (
              <li key={b.key}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className={`truncate ${mono ? 'font-mono text-xs' : ''} text-slate-300`} title={b.key}>
                    {b.key || '—'}
                  </span>
                  <span className="shrink-0 tabular-nums text-slate-400">
                    {fmtInt(b.count)}
                    {b.failure > 0 && <span className="ml-1 text-rose-400">· {fmtInt(b.failure)} failed</span>}
                  </span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded bg-ink-800" title={`${b.success} ok / ${b.failure} failed`}>
                  <div className="bg-emerald-500/80" style={{ width: pct(b.success, max) }} />
                  <div className="bg-rose-500/80" style={{ width: pct(b.failure, max) }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}

function Timeline({ data, interval }: { data: AuditTimeBucket[]; interval: string }) {
  const max = data.reduce((m, d) => Math.max(m, d.count), 0) || 1
  // Label roughly every Nth bucket to avoid crowding.
  const step = Math.max(1, Math.ceil(data.length / 12))
  return (
    <div>
      <div className="flex h-48 items-end gap-0.5">
        {data.map((d, i) => (
          <div
            key={d.bucket}
            className="group relative flex flex-1 flex-col justify-end"
            style={{ minWidth: 2 }}
            title={`${fmtBucket(d.bucket, interval)} — ${d.count} events (${d.success} ok, ${d.failure} failed)`}
          >
            <div className="flex flex-col justify-end" style={{ height: `${(d.count / max) * 100}%` }}>
              <div className="bg-rose-500/80" style={{ height: pct(d.failure, d.count || 1) }} />
              <div className="flex-1 bg-emerald-500/70" />
            </div>
            {i % step === 0 && (
              <div className="absolute -bottom-5 left-0 w-full truncate text-center text-[10px] text-slate-600">
                {fmtBucketShort(d.bucket, interval)}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-4 text-xs text-slate-500">
        <Legend className="bg-emerald-500/70" label="success" />
        <Legend className="bg-rose-500/80" label="failed" />
        <span className="ml-auto">peak {fmtInt(max)}/{interval}</span>
      </div>
    </div>
  )
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-sm ${className}`} />
      {label}
    </span>
  )
}

/* ---------- formatting helpers --------------------------------------------- */

function pct(part: number, whole: number): string {
  if (whole <= 0) return '0%'
  return `${(part / whole) * 100}%`
}
function fmtInt(n: number): string {
  return n.toLocaleString('en-US')
}
function fmtDuration(ms: number): string {
  if (!ms) return '0 ms'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(2)} s`
}
function fmtBucket(iso: string, interval: string): string {
  const d = new Date(iso)
  if (interval === 'hour') return d.toLocaleString()
  return d.toLocaleDateString()
}
function fmtBucketShort(iso: string, interval: string): string {
  const d = new Date(iso)
  if (interval === 'hour') return d.toLocaleTimeString([], { hour: '2-digit' })
  if (interval === 'month') return d.toLocaleDateString([], { month: 'short', year: '2-digit' })
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}
