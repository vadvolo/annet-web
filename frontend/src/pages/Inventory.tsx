import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { inventory } from '@/lib/endpoints'
import type { DeviceInfo } from '@/lib/types'
import { PageHeader, Button, Input, Select, Badge, LoadingPanel, ErrorPanel, EmptyState } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { Card } from '@/components/ui/primitives'
import { IconRefresh, IconSearch } from '@/components/icons'
import { deviceAliases } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { CopyButton } from '@/components/ui/CopyButton'

export function Inventory() {
  const navigate = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [vendor, setVendor] = useState('')
  const [platform, setPlatform] = useState('')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['inventory', {}],
    queryFn: ({ signal }) => inventory.list({}, signal),
  })

  const reload = useMutation({
    mutationFn: () => inventory.reload(),
    onSuccess: (res) => {
      toast.success(`Inventory reloaded — ${res.devices} devices`)
      qc.invalidateQueries({ queryKey: ['inventory'] })
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const devices = data?.devices ?? []

  const { vendors, platforms } = useMemo(() => {
    const v = new Set<string>()
    const p = new Set<string>()
    for (const d of devices) {
      if (d.vendor) v.add(d.vendor)
      if (d.platform) p.add(d.platform)
    }
    return { vendors: [...v].sort(), platforms: [...p].sort() }
  }, [devices])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return devices.filter((d) => {
      if (vendor && d.vendor !== vendor) return false
      if (platform && d.platform !== platform) return false
      if (q && !`${d.hostname} ${d.ip} ${d.description} ${deviceAliases(d).join(' ')}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [devices, search, vendor, platform])

  const hasFilters = Boolean(search.trim() || vendor || platform)
  const countLabel = isLoading
    ? 'Loading…'
    : hasFilters
      ? `${filtered.length} of ${devices.length} devices match`
      : `${devices.length} devices`

  return (
    <div>
      <PageHeader
        title="Inventory"
        description={countLabel}
        actions={
          <Button variant="secondary" onClick={() => reload.mutate()} loading={reload.isPending}>
            <IconRefresh className="h-4 w-4" />
            Reload
          </Button>
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hostname / IP…"
              className="pl-9"
            />
          </div>
          <Select value={vendor} onChange={(e) => setVendor(e.target.value)}>
            <option value="">All vendors</option>
            {vendors.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </Select>
          <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="">All platforms</option>
            {platforms.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </Select>
        </div>
      </Card>

      <Card>
        {isLoading && <LoadingPanel label="Loading inventory…" />}
        {isError && <div className="p-4"><ErrorPanel message={(error as Error).message} /></div>}
        {data && filtered.length === 0 && (
          <EmptyState
            title="No devices match"
            description={devices.length ? 'Adjust the filters above.' : 'The inventory is empty.'}
          />
        )}
        {filtered.length > 0 && (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Hostname</TH>
                  <TH>IP</TH>
                  <TH>Vendor</TH>
                  <TH>Platform</TH>
                  <TH>Port</TH>
                  <TH>Description</TH>
                </tr>
              </THead>
              <TBody>
                {filtered.map((d) => (
                  <DeviceRow key={d.hostname} device={d} onOpen={() => navigate(`/device/${encodeURIComponent(d.hostname)}`)} />
                ))}
              </TBody>
            </Table>
            <div className="border-t border-ink-800 px-4 py-2.5 text-xs text-slate-500">
              {filtered.length} of {devices.length} devices
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

function DeviceRow({ device, onOpen }: { device: DeviceInfo; onOpen: () => void }) {
  const aliases = deviceAliases(device)
  return (
    <TR onClick={onOpen}>
      <TD className="font-mono text-slate-100">
        <span className="inline-flex items-center gap-1.5">
          {device.hostname}
          <CopyButton value={device.hostname} title="Copy hostname" />
        </span>
        {aliases.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {aliases.map((a) => (
              <span key={a} className="rounded bg-ink-700/70 px-1.5 py-0.5 text-[11px] font-normal text-slate-400" title="alias">
                {a}
              </span>
            ))}
          </span>
        )}
      </TD>
      <TD className="font-mono text-slate-400">{device.ip || '—'}</TD>
      <TD>{device.vendor ? <Badge tone="neutral">{device.vendor}</Badge> : '—'}</TD>
      <TD className="text-slate-300">{device.platform || '—'}</TD>
      <TD className="text-slate-400">{device.port || 22}</TD>
      <TD className="max-w-xs truncate text-slate-400">{device.description || '—'}</TD>
    </TR>
  )
}
