import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { audit } from '@/lib/endpoints'
import { CopyButton } from '@/components/ui/CopyButton'
import type { AuditEvent, AuditFilter } from '@/lib/types'
import {
  PageHeader,
  Button,
  Card,
  Input,
  Select,
  Field,
  Badge,
  LoadingPanel,
  ErrorPanel,
  EmptyState,
} from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { Modal } from '@/components/ui/Modal'
import { formatTimestamp } from '@/lib/format'

const ACTIONS = ['gen', 'diff', 'patch', 'deploy', 'execute', 'check', 'state']
const SOURCES = ['api', 'cli', 'ssh', 'mcp']
const PAGE_SIZE = 50

export function AuditLog() {
  const [actor, setActor] = useState('')
  const [device, setDevice] = useState('')
  const [action, setAction] = useState('')
  const [source, setSource] = useState('')
  const [success, setSuccess] = useState('') // '' | 'true' | 'false'
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<AuditEvent | null>(null)

  const filter: AuditFilter = useMemo(
    () => ({
      actor: actor.trim() || undefined,
      device: device.trim() || undefined,
      action: action || undefined,
      source: source || undefined,
      success: success === '' ? undefined : success === 'true',
      from: fromDate || undefined,
      to: toDate || undefined,
      limit: PAGE_SIZE,
      offset,
    }),
    [actor, device, action, source, success, fromDate, toDate, offset],
  )

  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['audit', filter],
    queryFn: ({ signal }) => audit.list(filter, signal),
  })

  const events = data?.events ?? []
  const total = data?.total ?? 0

  const resetFilters = () => {
    setActor('')
    setDevice('')
    setAction('')
    setSource('')
    setSuccess('')
    setFromDate('')
    setToDate('')
    setOffset(0)
  }
  // Changing any filter jumps back to the first page.
  const onFilter = (setter: (v: string) => void) => (v: string) => {
    setter(v)
    setOffset(0)
  }

  const hasFilters = Boolean(actor || device || action || source || success || fromDate || toDate)
  const pageStart = total === 0 ? 0 : offset + 1
  const pageEnd = Math.min(offset + PAGE_SIZE, total)

  return (
    <div>
      <PageHeader
        title="Audit Log"
        description={isLoading ? 'Loading…' : `${total} recorded event${total === 1 ? '' : 's'}`}
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Actor">
            <Input value={actor} onChange={(e) => onFilter(setActor)(e.target.value)} placeholder="user…" />
          </Field>
          <Field label="Device">
            <Input value={device} onChange={(e) => onFilter(setDevice)(e.target.value)} placeholder="hostname / IP…" />
          </Field>
          <Field label="Action">
            <Select value={action} onChange={(e) => onFilter(setAction)(e.target.value)}>
              <option value="">All actions</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Source">
            <Select value={source} onChange={(e) => onFilter(setSource)(e.target.value)}>
              <option value="">All sources</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={success} onChange={(e) => onFilter(setSuccess)(e.target.value)}>
              <option value="">All</option>
              <option value="true">Success</option>
              <option value="false">Failed</option>
            </Select>
          </Field>
          <Field label="From">
            <Input type="date" value={fromDate} onChange={(e) => onFilter(setFromDate)(e.target.value)} />
          </Field>
          <Field label="To">
            <Input type="date" value={toDate} onChange={(e) => onFilter(setToDate)(e.target.value)} />
          </Field>
          {hasFilters && (
            <div className="flex items-end">
              <Button variant="ghost" onClick={resetFilters}>
                Reset filters
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Card>
        {isLoading && <LoadingPanel label="Loading audit trail…" />}
        {isError && (
          <div className="p-4">
            <ErrorPanel
              message={
                (error as Error).message +
                ' — the audit trail requires audit.enabled and a reachable PostgreSQL.'
              }
            />
          </div>
        )}
        {data && events.length === 0 && (
          <EmptyState
            title="No events"
            description={hasFilters ? 'No events match the filters.' : 'Nothing has been recorded yet.'}
          />
        )}
        {events.length > 0 && (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Timestamp</TH>
                  <TH>Actor</TH>
                  <TH>Source</TH>
                  <TH>Action</TH>
                  <TH>Devices</TH>
                  <TH>Status</TH>
                  <TH>Duration</TH>
                </tr>
              </THead>
              <TBody>
                {events.map((e) => (
                  <TR key={e.id} onClick={() => setSelected(e)}>
                    <TD className="whitespace-nowrap text-slate-300">{formatTimestamp(e.timestamp)}</TD>
                    <TD className="text-slate-200">
                      {e.actor}
                      {e.actor_role && <span className="ml-1 text-xs text-slate-500">({e.actor_role})</span>}
                    </TD>
                    <TD>
                      <Badge tone="info">{e.source}</Badge>
                    </TD>
                    <TD className="font-mono text-slate-100">{e.action}</TD>
                    <TD className="max-w-xs font-mono text-xs text-slate-400">
                      <DeviceLinks devices={e.devices} />
                    </TD>
                    <TD>
                      <Badge tone={e.success ? 'ok' : 'error'}>{e.success ? 'ok' : 'failed'}</Badge>
                    </TD>
                    <TD className="text-slate-400">{e.duration_ms != null ? `${e.duration_ms} ms` : '—'}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="flex items-center justify-between border-t border-ink-800 px-4 py-2.5 text-xs text-slate-500">
              <span>
                {pageStart}–{pageEnd} of {total}
                {isFetching && ' · updating…'}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  ← Prev
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={offset + PAGE_SIZE >= total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  Next →
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <AuditEventModal event={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

function AuditEventModal({ event, onClose }: { event: AuditEvent | null; onClose: () => void }) {
  return (
    <Modal
      open={Boolean(event)}
      onClose={onClose}
      className="max-w-2xl"
      title={
        event && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{event.action}</span>
            <Badge tone={event.success ? 'ok' : 'error'}>{event.success ? 'ok' : 'failed'}</Badge>
            <Badge tone="info">{event.source}</Badge>
          </span>
        )
      }
    >
      {event && (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Detail label="Timestamp" value={formatTimestamp(event.timestamp)} />
          <Detail label="Actor" value={`${event.actor}${event.actor_role ? ` (${event.actor_role})` : ''}`} />
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Devices</dt>
            <dd className="mt-0.5 font-mono text-sm text-slate-200">
              <DeviceLinks devices={event.devices} copy />
            </dd>
          </div>
          <Detail label="Duration" value={event.duration_ms != null ? `${event.duration_ms} ms` : '—'} />
          {event.command && <Detail label="Command" value={event.command} mono span2 />}
          {event.request_id && <Detail label="Request ID" value={event.request_id} mono />}
          {event.error && (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Error</dt>
              <dd className="mt-0.5">
                <ErrorPanel title={event.error.type} message={event.error.message} />
              </dd>
            </div>
          )}
          {event.params && Object.keys(event.params).length > 0 && (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-slate-500">Params</dt>
              <dd className="mt-1 overflow-auto rounded-lg border border-ink-700 bg-ink-950/80 p-3 font-mono text-xs text-slate-300">
                <pre className="whitespace-pre-wrap break-all">{JSON.stringify(event.params, null, 2)}</pre>
              </dd>
            </div>
          )}
        </dl>
      )}
    </Modal>
  )
}

const devicePath = (d: string) => `/device/${encodeURIComponent(d)}`

// DeviceLinks renders the audit event's devices as links to their device page.
// Audit devices may be a hostname or a bare management IP; DeviceDetail resolves
// either. stopPropagation keeps a click on the link (or copy button) from also
// triggering the surrounding clickable row.
function DeviceLinks({ devices, copy = false }: { devices?: string[]; copy?: boolean }) {
  if (!devices || devices.length === 0) return <>—</>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {devices.map((d, i) => (
        <span key={`${d}-${i}`} className="inline-flex items-center gap-1">
          <Link
            to={devicePath(d)}
            onClick={(e) => e.stopPropagation()}
            className="text-accent hover:underline"
            title="Open device page"
          >
            {d}
          </Link>
          {copy && <CopyButton value={d} title="Copy device" />}
          {!copy && i < devices.length - 1 && <span className="text-slate-600">,</span>}
        </span>
      ))}
    </span>
  )
}

function Detail({ label, value, mono, span2 }: { label: string; value: string; mono?: boolean; span2?: boolean }) {
  return (
    <div className={span2 ? 'sm:col-span-2' : undefined}>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className={'mt-0.5 text-sm text-slate-200' + (mono ? ' font-mono break-all' : '')}>{value}</dd>
    </div>
  )
}
