import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { deviceConfig } from '@/lib/endpoints'
import type { DeviceConfigResponse, ParsedConfig } from '@/lib/types'
import { Card, CardHeader, Badge, Select, ErrorPanel, EmptyState, Spinner } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { interfaceTone } from '@/lib/format'

// Format a netgrab stamp (YYYYMMDD-HHMMSS, UTC) as "YYYY-MM-DD HH:MM UTC".
function formatStamp(ts: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(ts)
  if (!m) return ts
  const [, y, mo, d, h, mi] = m
  return `${y}-${mo}-${d} ${h}:${mi} UTC`
}

export function ConfigTab({ host }: { host: string }) {
  const [version, setVersion] = useState<string | undefined>(undefined)

  const { data, isLoading, isError, error } = useQuery<DeviceConfigResponse>({
    queryKey: ['config', host, version ?? 'latest'],
    queryFn: ({ signal }) => deviceConfig.get(host, version, signal),
    retry: false,
  })

  if (isLoading) {
    return (
      <Card>
        <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-400">
          <Spinner /> Loading collected configuration…
        </div>
      </Card>
    )
  }

  if (isError) {
    const msg = (error as Error).message
    return (
      <ErrorPanel
        title="No collected configuration"
        message={
          /not configured/i.test(msg)
            ? 'The netgrab integration is not configured on this server.'
            : /no collected config|not found|404/i.test(msg)
              ? `netgrab has no collected config for ${host} yet.`
              : msg
        }
      />
    )
  }

  if (!data) {
    return (
      <Card>
        <EmptyState title="No configuration" description="Nothing was returned for this device." />
      </Card>
    )
  }

  const p = data.parsed

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Configuration"
          subtitle={
            <span className="flex items-center gap-2">
              Collected by netgrab · read-only
              {p?.parser && <Badge tone="neutral">{p.parser}</Badge>}
            </span>
          }
          action={
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Snapshot</span>
              <Select
                value={data.timestamp ?? ''}
                onChange={(e) => setVersion(e.target.value || undefined)}
                className="sm:max-w-xs"
              >
                {data.versions.map((v, i) => (
                  <option key={v.timestamp} value={v.timestamp}>
                    {formatStamp(v.timestamp)}
                    {i === 0 ? ' (latest)' : ''}
                    {v.has_raw ? '' : ' · parsed-only'}
                    {v.has_parsed ? '' : ' · raw-only'}
                  </option>
                ))}
              </Select>
            </div>
          }
        />
        {p && <MetaGrid parsed={p} />}
      </Card>

      {p?.warnings && p.warnings.length > 0 && (
        <ErrorPanel title="Parser warnings" message={p.warnings.join('\n')} />
      )}

      {data.raw ? (
        <Card>
          <CardHeader
            title="Raw configuration"
            subtitle={p?.source_command ? <span className="font-mono text-xs">{p.source_command}</span> : undefined}
          />
          <div className="p-4">
            <CodeBlock content={data.raw} />
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState title="No raw config in this snapshot" description="Only a parsed model was collected for this timestamp." />
        </Card>
      )}

      {p?.interfaces && p.interfaces.length > 0 && <InterfacesCard parsed={p} />}
      {p?.vlans && p.vlans.length > 0 && <VlansCard parsed={p} />}
      {p?.routes && p.routes.length > 0 && <RoutesCard parsed={p} />}
    </div>
  )
}

function MetaGrid({ parsed }: { parsed: ParsedConfig }) {
  const rows: [string, string | undefined][] = [
    ['Vendor', parsed.vendor],
    ['Platform', parsed.platform],
    ['Model', parsed.model],
    ['OS version', parsed.os_version],
    ['Serial', parsed.serial],
    ['Management IP', parsed.management_ip],
    ['Collected at', parsed.collected_at],
    ['Config size', parsed.raw_config_bytes ? `${parsed.raw_config_bytes} B` : undefined],
    ['SHA-256', parsed.raw_config_sha256 ? parsed.raw_config_sha256.slice(0, 16) + '…' : undefined],
  ]
  return (
    <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt>
          <dd className="mt-0.5 font-mono text-sm text-slate-200">{v || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

function InterfacesCard({ parsed }: { parsed: ParsedConfig }) {
  const ifaces = parsed.interfaces ?? []
  return (
    <Card>
      <CardHeader title={`Interfaces (${ifaces.length})`} />
      <Table>
        <THead>
          <tr>
            <TH>Name</TH>
            <TH>Enabled</TH>
            <TH>Type</TH>
            <TH>Description</TH>
            <TH>IPs</TH>
            <TH>Mode</TH>
            <TH>VLAN</TH>
            <TH>MTU</TH>
          </tr>
        </THead>
        <TBody>
          {ifaces.map((i) => (
            <TR key={i.name}>
              <TD className="font-mono text-slate-100">{i.name}</TD>
              <TD><Badge tone={interfaceTone(i.enabled ? 'up' : 'down')}>{i.enabled ? 'yes' : 'no'}</Badge></TD>
              <TD className="text-slate-400">{i.type || '—'}</TD>
              <TD className="max-w-xs truncate text-slate-400">{i.description || '—'}</TD>
              <TD className="font-mono text-xs text-slate-400">{i.ip_addresses?.join(', ') || '—'}</TD>
              <TD className="text-slate-400">{i.mode || '—'}</TD>
              <TD className="text-slate-400">
                {i.access_vlan ? i.access_vlan : i.tagged_vlans?.length ? i.tagged_vlans.join(',') : '—'}
              </TD>
              <TD className="text-slate-400">{i.mtu || '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function VlansCard({ parsed }: { parsed: ParsedConfig }) {
  const vlans = parsed.vlans ?? []
  return (
    <Card>
      <CardHeader title={`VLANs (${vlans.length})`} />
      <Table>
        <THead>
          <tr><TH>ID</TH><TH>Name</TH></tr>
        </THead>
        <TBody>
          {vlans.map((v) => (
            <TR key={v.id}>
              <TD className="font-mono text-slate-100">{v.id}</TD>
              <TD className="text-slate-400">{v.name || '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}

function RoutesCard({ parsed }: { parsed: ParsedConfig }) {
  const routes = parsed.routes ?? []
  return (
    <Card>
      <CardHeader title={`Routes (${routes.length})`} />
      <Table>
        <THead>
          <tr><TH>Prefix</TH><TH>Next hop</TH><TH>Distance</TH></tr>
        </THead>
        <TBody>
          {routes.map((r, i) => (
            <TR key={i}>
              <TD className="font-mono text-slate-100">{r.prefix}</TD>
              <TD className="font-mono text-slate-400">{r.next_hop || '—'}</TD>
              <TD className="text-slate-400">{r.distance ?? '—'}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  )
}
