import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueries, useQuery } from '@tanstack/react-query'
import { checkeast, inventory } from '@/lib/endpoints'
import type { StoredDiff } from '@/lib/types'
import { Badge, Card, EmptyState, ErrorPanel, Field, Input, LoadingPanel, Select } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { Modal } from '@/components/ui/Modal'
import { DiffViewer } from '@/components/ui/DiffViewer'
import { deviceAliases, formatTimestamp } from '@/lib/format'
import { IconSearch } from '@/components/icons'

/**
 * Lists diffs archived to S3 by /checkeast, newest first, and shows the full
 * diff text in a modal on click. Reused by the Diff Tracker page (all devices)
 * and the device page's "Stored Diffs" tab (single host).
 */
export function StoredDiffsView({
  host,
  matchHosts,
  showHostColumn = true,
  showSearch = true,
  showFilters = false,
}: {
  // Server-side filter to a single host (exact match).
  host?: string
  // Client-side filter to any of these names (hostname + ip + aliases). Diffs
  // are archived under whatever target ran the diff — often the IP/alias — so a
  // device page must match its whole name set, not just the hostname.
  matchHosts?: string[]
  showHostColumn?: boolean
  showSearch?: boolean
  // Full filter bar (search + vendor + date range) and a Vendor column. Vendor
  // is resolved from inventory, since a stored diff only carries its host key.
  showFilters?: boolean
}) {
  const [search, setSearch] = useState('')
  const [vendor, setVendor] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [hideEmpty, setHideEmpty] = useState(true)
  const [selected, setSelected] = useState<StoredDiff | null>(null)

  // When matching a name set, fetch all runs and filter client-side; this also
  // shares the ['checkeast-runs',''] cache with the Diff Tracker page.
  const apiHost = matchHosts ? undefined : host
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['checkeast-runs', apiHost ?? ''],
    queryFn: ({ signal }) => checkeast.runs(apiHost, signal),
  })

  const diffs = useMemo(() => {
    const all = data?.diffs ?? []
    if (!matchHosts || matchHosts.length === 0) return all
    const set = new Set(matchHosts.filter(Boolean).map((s) => s.toLowerCase()))
    return all.filter((d) => set.has(d.host.toLowerCase()))
  }, [data, matchHosts])

  // Diffs are keyed by the diff target (often an IP/alias). Resolve each to its
  // inventory device so the table can link to the canonical host and filter by
  // vendor (a stored diff carries no vendor of its own).
  const { data: inv } = useQuery({
    queryKey: ['inventory', {}],
    queryFn: ({ signal }) => inventory.list({}, signal),
    enabled: showHostColumn || showFilters,
  })
  const nameToDevice = useMemo(() => {
    const m = new Map<string, { hostname: string; vendor: string }>()
    for (const d of inv?.devices ?? []) {
      const val = { hostname: d.hostname, vendor: (d.vendor ?? '').toLowerCase() }
      m.set(d.hostname.toLowerCase(), val)
      if (d.ip) m.set(String(d.ip).toLowerCase(), val)
      for (const a of deviceAliases(d)) m.set(a.toLowerCase(), val)
    }
    return m
  }, [inv])
  const canonical = (h: string) => nameToDevice.get(h.toLowerCase())?.hostname ?? h
  const vendorOf = (h: string) => nameToDevice.get(h.toLowerCase())?.vendor ?? ''

  const vendors = useMemo(() => {
    const s = new Set<string>()
    for (const d of diffs) {
      const v = vendorOf(d.host)
      if (v) s.add(v)
    }
    return [...s].sort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diffs, nameToDevice])

  // The list metadata carries only byte size; +/- line counts need the diff
  // body. Fetch non-empty diffs' content (shared cache with the modal/grouped
  // view) and count added/removed lines. Empty diffs render "—".
  const bodyTargets = useMemo(() => diffs.filter((d) => (d.size ?? 0) > 0), [diffs])
  const bodyQs = useQueries({
    queries: bodyTargets.map((d) => ({
      queryKey: ['checkeast-object', d.key] as const,
      queryFn: ({ signal }: { signal?: AbortSignal }): Promise<string> => checkeast.object(d.key, signal),
      staleTime: 5 * 60 * 1000,
    })),
  })
  const changesByKey = useMemo(() => {
    const m = new Map<string, DiffCount>()
    bodyTargets.forEach((d, i) => {
      const q = bodyQs[i]
      if (q?.isSuccess) m.set(d.key, countDiffLines(q.data))
    })
    return m
  }, [bodyTargets, bodyQs])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null
    const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null
    return diffs.filter((d) => {
      if (hideEmpty) {
        if ((d.size ?? 0) === 0) return false
        // Non-zero bytes but no real +/- change (e.g. header-only): hide once the
        // body has loaded and confirms 0/0. Still-loading rows stay visible.
        const c = changesByKey.get(d.key)
        if (c && c.add === 0 && c.del === 0) return false
      }
      if (q && !`${d.host} ${d.run_id} ${canonical(d.host)}`.toLowerCase().includes(q)) return false
      if (vendor && vendorOf(d.host) !== vendor) return false
      const ts = new Date(d.timestamp || d.last_modified)
      if (from && ts < from) return false
      if (to && ts > to) return false
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diffs, search, vendor, fromDate, toDate, hideEmpty, changesByKey, nameToDevice])

  const hasFilters = Boolean(search || vendor || fromDate || toDate)
  const resetFilters = () => {
    setSearch('')
    setVendor('')
    setFromDate('')
    setToDate('')
  }

  if (isLoading) {
    return (
      <Card>
        <LoadingPanel label="Loading stored diffs…" />
      </Card>
    )
  }

  if (isError) {
    return (
      <Card>
        <div className="p-4">
          <ErrorPanel message={(error as Error).message} />
        </div>
      </Card>
    )
  }

  if (data && !data.enabled) {
    return (
      <Card>
        <EmptyState
          title="Diff archival is disabled"
          description="Enable checkeast.s3 in the annet-oil config to archive diffs to S3, then run a diff via the checkeast endpoint."
        />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {showFilters ? (
        <Card className="p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Search">
              <div className="relative">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="device / run…"
                  className="pl-9"
                />
              </div>
            </Field>
            <Field label="Vendor">
              <Select value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">All vendors</option>
                {vendors.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="From">
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </Field>
            <Field label="To">
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </Field>
          </div>
          <label className="mt-2 flex w-fit items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={hideEmpty}
              onChange={(e) => setHideEmpty(e.target.checked)}
              className="h-3.5 w-3.5 accent-cyan-400"
            />
            Hide empty &amp; no-change (+0 −0) diffs
          </label>
          {hasFilters && (
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
              <span>
                {filtered.length} of {diffs.length} match
              </span>
              <button onClick={resetFilters} className="link">
                Reset filters
              </button>
            </div>
          )}
        </Card>
      ) : (
        showSearch &&
        diffs.length > 0 && (
          <Card className="p-3">
            <div className="relative sm:max-w-sm">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by device / run…"
                className="pl-9"
              />
            </div>
          </Card>
        )
      )}

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            title="No stored diffs"
            description={
              host
                ? 'No archived diffs for this device yet.'
                : 'No diffs have been archived to S3 yet. Run a diff via the checkeast endpoint to create one.'
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  {showHostColumn && <TH>Device</TH>}
                  {showFilters && <TH>Vendor</TH>}
                  <TH>Timestamp</TH>
                  <TH>Changes</TH>
                  <TH>Run</TH>
                </tr>
              </THead>
              <TBody>
                {filtered.map((d) => (
                  <TR key={d.key} onClick={() => setSelected(d)}>
                    {showHostColumn && (
                      <TD className="font-mono text-slate-100">
                        <Link
                          to={`/device/${encodeURIComponent(canonical(d.host))}?tab=archive`}
                          className="link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canonical(d.host)}
                        </Link>
                        {canonical(d.host) !== d.host && (
                          <span className="ml-2 text-xs font-normal text-slate-500">{d.host}</span>
                        )}
                      </TD>
                    )}
                    {showFilters && (
                      <TD>{vendorOf(d.host) ? <Badge tone="neutral">{vendorOf(d.host)}</Badge> : '—'}</TD>
                    )}
                    <TD className="text-slate-300">{formatTimestamp(d.timestamp || d.last_modified)}</TD>
                    <TD>
                      <DiffCounts size={d.size} counts={changesByKey.get(d.key)} />
                    </TD>
                    <TD className="max-w-xs truncate font-mono text-xs text-slate-500">{d.run_id}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="border-t border-ink-800 px-4 py-2.5 text-xs text-slate-500">
              {filtered.length} of {diffs.length} stored diff{diffs.length === 1 ? '' : 's'}
            </div>
          </>
        )}
      </Card>

      <StoredDiffModal diff={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

interface DiffCount {
  add: number
  del: number
}

// Count added/removed lines in an annet diff: lines starting with +/- but not
// the +++/--- file markers (annet diffs don't use them, but be safe).
function countDiffLines(text: string): DiffCount {
  let add = 0
  let del = 0
  for (const l of text.split('\n')) {
    if (l.startsWith('+') && !l.startsWith('+++')) add++
    else if (l.startsWith('-') && !l.startsWith('---')) del++
  }
  return { add, del }
}

function DiffCounts({ size, counts }: { size?: number; counts?: DiffCount }) {
  if ((size ?? 0) === 0) return <span className="text-slate-500">—</span>
  if (!counts) return <span className="text-slate-600">…</span>
  return (
    <span className="font-mono text-xs">
      <span className="text-emerald-400">+{counts.add}</span>{' '}
      <span className="text-rose-400">−{counts.del}</span>
    </span>
  )
}

function StoredDiffModal({ diff, onClose }: { diff: StoredDiff | null; onClose: () => void }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['checkeast-object', diff?.key ?? ''],
    queryFn: ({ signal }) => checkeast.object(diff!.key, signal),
    enabled: Boolean(diff),
  })

  return (
    <Modal
      open={Boolean(diff)}
      onClose={onClose}
      className="max-w-[95vw]"
      title={
        diff && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{diff.host}</span>
            <Badge tone="info">{formatTimestamp(diff.timestamp || diff.last_modified)}</Badge>
          </span>
        )
      }
    >
      {isLoading && <LoadingPanel label="Fetching diff…" />}
      {isError && <ErrorPanel message={(error as Error).message} />}
      {data !== undefined && !isLoading && !isError && <DiffViewer content={data} maxHeight="82vh" />}
    </Modal>
  )
}
