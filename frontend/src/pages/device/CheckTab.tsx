import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { check } from '@/lib/endpoints'
import type { CheckResult } from '@/lib/types'
import { Button, Card, CardHeader, Input, Field, Badge, StatusDot, ErrorPanel } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { parseList, formatTimestamp } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'

export function CheckTab({ host }: { host: string }) {
  const toast = useToast()
  const [ports, setPorts] = useState('22')
  const [login, setLogin] = useState(true)
  const [timeout, setTimeoutVal] = useState('3')
  const [result, setResult] = useState<CheckResult | null>(null)

  const run = useMutation({
    mutationFn: () =>
      check.run({
        host,
        ports: parseList(ports).map(Number).filter((n) => Number.isFinite(n)),
        login,
        timeout: Number(timeout) || undefined,
      }),
    onSuccess: (res) => setResult(res),
    onError: (e) => toast.error((e as Error).message),
  })

  const loginTone = (v: string) => (v === 'ok' ? 'ok' : v === 'skipped' || v === '' ? 'neutral' : 'error')

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Availability check" subtitle="Probe reachability, TCP ports and SSH login" />
        <div className="grid gap-4 p-4 sm:grid-cols-4">
          <Field label="Ports" hint="comma-separated">
            <Input value={ports} onChange={(e) => setPorts(e.target.value)} placeholder="22, 23, 10022" />
          </Field>
          <Field label="Timeout (s)">
            <Input type="number" min={1} value={timeout} onChange={(e) => setTimeoutVal(e.target.value)} />
          </Field>
          <Field label="SSH login">
            <label className="flex h-10 items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={login} onChange={(e) => setLogin(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
              Attempt login
            </label>
          </Field>
          <div className="flex items-end">
            <Button variant="primary" onClick={() => run.mutate()} loading={run.isPending} className="w-full">
              Run check
            </Button>
          </div>
        </div>
      </Card>

      {run.isError && <ErrorPanel message={(run.error as Error).message} />}

      {result && (
        <Card>
          <CardHeader
            title={result.hostname}
            subtitle={`${result.ip || 'no IP'} · ${result.vendor || 'unknown vendor'} · ${formatTimestamp(result.timestamp)}`}
            action={<Badge tone={result.reachable ? 'ok' : 'error'}>{result.reachable ? 'reachable' : 'unreachable'}</Badge>}
          />
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="flex items-center gap-2">
                <StatusDot tone={result.reachable ? 'ok' : 'error'} />
                <span className="text-slate-400">reachability</span>
              </span>
              <span className="flex items-center gap-2">
                <StatusDot tone={loginTone(result.login)} />
                <span className="text-slate-400">login: <span className="text-slate-200">{result.login || 'n/a'}</span></span>
                {result.login_user && <span className="text-xs text-slate-500">as {result.login_user}</span>}
              </span>
              <span className="text-xs text-slate-500">{result.duration_ms} ms</span>
            </div>

            {result.error && <ErrorPanel title={result.error.type || 'error'} message={result.error.message} />}

            {result.ports?.length > 0 && (
              <Table>
                <THead>
                  <tr><TH>Port</TH><TH>State</TH><TH>Latency</TH><TH>Error</TH></tr>
                </THead>
                <TBody>
                  {result.ports.map((p) => (
                    <TR key={p.port}>
                      <TD className="font-mono text-slate-100">{p.port}</TD>
                      <TD><Badge tone={p.open ? 'ok' : 'error'}>{p.open ? 'open' : 'closed'}</Badge></TD>
                      <TD className="text-slate-400">{p.open ? `${p.latency_ms} ms` : '—'}</TD>
                      <TD className="text-rose-300/80">{p.error || '—'}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
