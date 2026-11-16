import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { inventory } from '@/lib/endpoints'
import { netvars } from '@/lib/netvars'
import type { DeviceInfo } from '@/lib/types'
import { PageHeader, Card, CardHeader, Field, Input, Badge, EmptyState, ErrorPanel, LoadingPanel } from '@/components/ui/primitives'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { IconSearch } from '@/components/icons'

/**
 * Shows the effective config variables resolved by orion-netvars ("nethub") for
 * a device, so it's clear which values are actually set. Common (site-wide) vars
 * are always shown; pick a device for its fully-merged var set + B2B services.
 */
export function Vars() {
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<DeviceInfo | null>(null)

  const { data: inv } = useQuery({
    queryKey: ['inventory', {}],
    queryFn: ({ signal }) => inventory.list({}, signal),
  })
  const devices = inv?.devices ?? []
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    return devices.filter((d) => `${d.hostname} ${d.ip}`.toLowerCase().includes(s)).slice(0, 25)
  }, [devices, q])

  const commonQ = useQuery({
    queryKey: ['netvars-common'],
    queryFn: ({ signal }) => netvars.common(signal),
  })

  return (
    <div>
      <PageHeader title="Config Vars" description='Effective values resolved by orion-netvars ("nethub")' />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        {/* Common vars */}
        <Card>
          <CardHeader title="Common" subtitle="Site-wide defaults" />
          <div className="p-4">
            {commonQ.isLoading && <LoadingPanel label="Loading common vars…" />}
            {commonQ.isError && <ErrorPanel message={(commonQ.error as Error).message} />}
            {commonQ.data && <VarTree data={commonQ.data} />}
          </div>
        </Card>

        {/* Device picker + its vars */}
        <div className="space-y-4">
          <Card className="p-3">
            <Field label="Device">
              <div className="relative">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input
                  value={selected ? `${selected.hostname}${selected.hostname !== selected.ip ? `  (${selected.ip})` : ''}` : q}
                  onChange={(e) => {
                    setSelected(null)
                    setQ(e.target.value)
                  }}
                  placeholder="search hostname / ip…"
                  className="pl-9 font-mono"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
            </Field>
            {!selected && matches.length > 0 && (
              <ul className="mt-2 max-h-64 overflow-auto rounded-lg border border-ink-700 bg-ink-850">
                {matches.map((d) => (
                  <li key={`${d.hostname}-${d.ip}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(d)
                        setQ('')
                      }}
                      className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left hover:bg-ink-800"
                    >
                      <span className="font-mono text-sm text-slate-100">{d.hostname}</span>
                      <span className="flex items-center gap-2 text-xs text-slate-500">
                        {d.vendor && <Badge tone="neutral">{d.vendor}</Badge>}
                        {d.hostname !== d.ip && <span className="font-mono">{d.ip}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {selected ? (
            <DeviceVars device={selected} />
          ) : (
            <Card>
              <EmptyState title="Pick a device" description="Search above to see its resolved variables and services." />
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function DeviceVars({ device }: { device: DeviceInfo }) {
  const [raw, setRaw] = useState(false)
  const sel = {
    hostname: device.hostname,
    ip: device.ip,
    vendor: device.vendor,
    platform: device.platform,
  }
  const varsQ = useQuery({
    queryKey: ['netvars-vars', sel],
    queryFn: ({ signal }) => netvars.deviceVars(sel, signal),
  })
  const svcQ = useQuery({
    queryKey: ['netvars-services', device.hostname || device.ip],
    queryFn: ({ signal }) => netvars.deviceServices(device.hostname || device.ip, signal),
  })

  return (
    <>
      <Card>
        <CardHeader
          title={<span className="font-mono">{device.hostname}</span>}
          subtitle={`${device.vendor || '—'} · ${device.platform || '—'}`}
          action={
            <button className="link text-xs" onClick={() => setRaw((v) => !v)}>
              {raw ? 'Tree view' : 'Raw JSON'}
            </button>
          }
        />
        <div className="p-4">
          {varsQ.isLoading && <LoadingPanel label="Resolving vars…" />}
          {varsQ.isError && <ErrorPanel message={(varsQ.error as Error).message} />}
          {varsQ.data &&
            (Object.keys(varsQ.data).length === 0 ? (
              <EmptyState title="No vars resolved" description="netvars returned an empty set for this device." />
            ) : raw ? (
              <CodeBlock content={JSON.stringify(varsQ.data, null, 2)} />
            ) : (
              <VarTree data={varsQ.data} />
            ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="B2B services" />
        <div className="p-4">
          {svcQ.isLoading && <LoadingPanel label="Loading services…" />}
          {svcQ.isError && <ErrorPanel message={(svcQ.error as Error).message} />}
          {svcQ.data && (svcQ.data.length === 0 ? (
            <p className="text-sm text-slate-500">No B2B services attached.</p>
          ) : (
            <VarTree data={svcQ.data} />
          ))}
        </div>
      </Card>
    </>
  )
}

// ---- recursive key/value renderer -----------------------------------------

function isLeaf(v: unknown): boolean {
  return v === null || typeof v !== 'object'
}

function fmt(v: unknown): string {
  if (v === null) return 'null'
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'string') return v === '' ? '""' : v
  return String(v)
}

function VarTree({ data }: { data: unknown }) {
  if (isLeaf(data)) return <span className="font-mono text-sm text-cyan-300">{fmt(data)}</span>

  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="text-sm text-slate-500">[]</span>
    return (
      <ul className="space-y-1">
        {data.map((v, i) => (
          <li key={i} className="border-l border-ink-700 pl-3">
            <VarTree data={v} />
          </li>
        ))}
      </ul>
    )
  }

  const entries = Object.entries(data as Record<string, unknown>)
  if (entries.length === 0) return <span className="text-sm text-slate-500">{'{}'}</span>
  return (
    <ul className="space-y-1">
      {entries.map(([k, v]) => (
        <li key={k}>
          {isLeaf(v) ? (
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-medium text-slate-300">{k}</span>
              <VarTree data={v} />
            </div>
          ) : (
            <details open>
              <summary className="cursor-pointer text-sm font-medium text-slate-300">{k}</summary>
              <div className="ml-3 mt-1 border-l border-ink-700 pl-3">
                <VarTree data={v} />
              </div>
            </details>
          )}
        </li>
      ))}
    </ul>
  )
}
