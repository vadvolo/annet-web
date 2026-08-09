import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { containers, inventory } from '@/lib/endpoints'
import type { CommandRequest, DeviceInfo } from '@/lib/types'
import { PageHeader, Card, CardHeader, Button, Input, Select, Field } from '@/components/ui/primitives'
import { DiffDeployPanel } from '@/components/DiffDeployPanel'
import { deviceAliases, parseList } from '@/lib/format'
import { IconSearch } from '@/components/icons'

/**
 * Target selection for a config diff/deploy. annet-oil targets by a list of
 * hostnames (+ optional container), so "group / role / vendor" is expressed by
 * filtering the inventory and selecting the resulting hosts.
 */
export function Diff() {
  const invQ = useQuery({ queryKey: ['inventory', {}], queryFn: ({ signal }) => inventory.list({}, signal) })
  const contQ = useQuery({ queryKey: ['containers'], queryFn: ({ signal }) => containers.list(signal) })

  const devices = invQ.data?.devices ?? []
  const [search, setSearch] = useState('')
  const [vendor, setVendor] = useState('')
  const [platform, setPlatform] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [manual, setManual] = useState('')
  const [container, setContainer] = useState('')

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
      if (q && !`${d.hostname} ${d.ip} ${deviceAliases(d).join(' ')}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [devices, search, vendor, platform])

  const toggle = (hostname: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(hostname)) next.delete(hostname)
      else next.add(hostname)
      return next
    })
  }

  const selectAllFiltered = () => setSelected((prev) => new Set([...prev, ...filtered.map((d) => d.hostname)]))
  const clearSelection = () => {
    setSelected(new Set())
    setManual('')
  }

  // Remove a target regardless of its source (inventory selection or manual).
  const removeTarget = (name: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.delete(name)
      return next
    })
    setManual((prev) => parseList(prev).filter((x) => x !== name).join(' '))
  }

  // Effective target = selected inventory hosts ∪ manually-typed hostnames.
  const manualHosts = parseList(manual)
  const targetHosts = useMemo(() => {
    const set = new Set<string>([...selected, ...manualHosts])
    return [...set]
  }, [selected, manualHosts])

  const request: CommandRequest = {
    filters: targetHosts,
    ...(container ? { container } : {}),
  }

  const targetSummary =
    targetHosts.length === 0
      ? undefined
      : targetHosts.length <= 3
        ? targetHosts.join(', ')
        : `${targetHosts.slice(0, 3).join(', ')} +${targetHosts.length - 3} more`

  return (
    <div>
      <PageHeader
        title="Diff & Deploy"
        description="Select target devices, calculate the configuration diff, then deploy."
      />

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Target picker */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Targets"
            subtitle={`${targetHosts.length} selected`}
            action={
              <Button size="sm" variant="ghost" onClick={clearSelection} disabled={selected.size === 0}>
                Clear
              </Button>
            }
          />
          <div className="space-y-3 p-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="relative sm:col-span-3">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-9" />
              </div>
              <Select value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">Vendor</option>
                {vendors.map((v) => <option key={v} value={v}>{v}</option>)}
              </Select>
              <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option value="">Platform</option>
                {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
              <Button size="sm" variant="secondary" onClick={selectAllFiltered} disabled={filtered.length === 0}>
                Add {filtered.length}
              </Button>
            </div>

            <div className="max-h-72 overflow-auto rounded-lg border border-ink-700">
              {invQ.isLoading && <p className="p-4 text-sm text-slate-500">Loading…</p>}
              {!invQ.isLoading && filtered.length === 0 && (
                <p className="p-4 text-sm text-slate-500">No devices match.</p>
              )}
              <ul className="divide-y divide-ink-800">
                {filtered.map((d) => (
                  <DevicePickRow key={d.hostname} device={d} selected={selected} onToggle={toggle} />
                ))}
              </ul>
            </div>

            <Field label="Additional hostnames" hint="Manually add hosts not shown above (space/comma separated).">
              <Input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="core1.example.com core2.example.com" className="font-mono" />
            </Field>

            <Field label="Container" hint="Optional — force a specific annet backend.">
              <Select value={container} onChange={(e) => setContainer(e.target.value)}>
                <option value="">Auto (route by hostname)</option>
                {Object.values(contQ.data ?? {}).map((c) => (
                  <option key={c.name} value={c.name}>{c.name}{c.default ? ' (default)' : ''}</option>
                ))}
              </Select>
            </Field>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="field-label mb-0">Selected targets ({targetHosts.length})</span>
                {targetHosts.length > 0 && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-xs text-slate-400 hover:text-slate-200"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {targetHosts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-ink-700 px-3 py-3 text-xs text-slate-500">
                  Nothing selected yet. Pick devices above or add hostnames manually.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {targetHosts.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => removeTarget(h)}
                      title="Remove from selection"
                      className="group inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-xs text-accent transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      {h}
                      <span className="text-accent/60 group-hover:text-rose-300">✕</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Diff / deploy */}
        <div className="lg:col-span-3">
          {targetHosts.length === 0 ? (
            <Card>
              <div className="px-6 py-16 text-center text-sm text-slate-500">
                Select at least one target device to calculate a diff.
              </div>
            </Card>
          ) : (
            <DiffDeployPanel request={request} targetSummary={targetSummary} targetValid={targetHosts.length > 0} />
          )}
        </div>
      </div>
    </div>
  )
}

function DevicePickRow({
  device,
  selected,
  onToggle,
}: {
  device: DeviceInfo
  selected: Set<string>
  onToggle: (name: string) => void
}) {
  const aliases = deviceAliases(device)
  return (
    <li className="px-3 py-2 hover:bg-ink-800/50">
      <label className="flex cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={selected.has(device.hostname)}
          onChange={() => onToggle(device.hostname)}
          className="h-4 w-4 accent-cyan-400"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-sm text-slate-100">{device.hostname}</span>
          <span className="block truncate text-xs text-slate-500">
            {device.vendor || '—'} · {device.platform || '—'}
          </span>
        </span>
      </label>
      {aliases.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1 pl-7">
          {aliases.map((a) => {
            const active = selected.has(a)
            return (
              <button
                key={a}
                type="button"
                onClick={() => onToggle(a)}
                title={active ? 'Remove alias target' : 'Add alias as target'}
                className={
                  'rounded-full border px-2 py-0.5 font-mono text-[11px] transition-colors ' +
                  (active
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : 'border-ink-600 text-slate-400 hover:text-slate-200')
                }
              >
                {a}
              </button>
            )
          })}
        </div>
      )}
    </li>
  )
}
