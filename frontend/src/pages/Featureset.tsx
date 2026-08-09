import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { featureset } from '@/lib/endpoints'
import type { FeatureSet } from '@/lib/types'
import { PageHeader, Card, CardHeader, Button, Input, Field, Badge, ErrorPanel, EmptyState } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { useToast } from '@/components/ui/Toast'

function supportTone(support: string): 'ok' | 'warn' | 'error' | 'neutral' {
  const s = support.toLowerCase()
  if (s.includes('yes') || s.includes('support') || s.includes('full')) return 'ok'
  if (s.includes('partial') || s.includes('limited')) return 'warn'
  if (s.includes('no') || s.includes('unsupported')) return 'error'
  return 'neutral'
}

export function Featureset() {
  const toast = useToast()
  const [vendor, setVendor] = useState('')
  const [model, setModel] = useState('')
  const [version, setVersion] = useState('')
  const [feature, setFeature] = useState('')
  const [result, setResult] = useState<FeatureSet | null>(null)

  const run = useMutation({
    mutationFn: () => featureset.get({ vendor, model, version: version || undefined, feature: feature || undefined }),
    onSuccess: (res) => setResult(res),
    onError: (e) => toast.error((e as Error).message),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!model.trim()) {
      toast.error('Model is required')
      return
    }
    run.mutate()
  }

  return (
    <div>
      <PageHeader title="Feature Set" description="Platform capability lookup by vendor / model / version." />

      <Card className="mb-4">
        <CardHeader title="Query" />
        <form onSubmit={submit} className="grid gap-4 p-4 sm:grid-cols-5">
          <Field label="Vendor"><Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="juniper" /></Field>
          <Field label="Model *"><Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="EX4100-48MP" required /></Field>
          <Field label="Version"><Input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="24.4R2.23" /></Field>
          <Field label="Feature"><Input value={feature} onChange={(e) => setFeature(e.target.value)} placeholder="ptp" /></Field>
          <div className="flex items-end">
            <Button type="submit" variant="primary" loading={run.isPending} className="w-full">Look up</Button>
          </div>
        </form>
      </Card>

      {run.isError && <ErrorPanel message={(run.error as Error).message} />}

      {result && (
        <Card>
          <CardHeader
            title={`${result.vendor} ${result.model}`}
            subtitle={[result.family, result.platform, result.version].filter(Boolean).join(' · ') || undefined}
            action={<Badge tone={result.matched ? 'ok' : 'warn'}>{result.matched ? 'matched' : 'no exact match'}</Badge>}
          />
          <div className="p-4">
            {result.warnings?.map((w, i) => (
              <div key={i} className="mb-2 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">{w}</div>
            ))}
            {result.features?.length ? (
              <Table>
                <THead>
                  <tr><TH>Feature</TH><TH>Category</TH><TH>Support</TH><TH>Notes</TH></tr>
                </THead>
                <TBody>
                  {result.features.map((f, i) => (
                    <TR key={i}>
                      <TD className="text-slate-100">{f.title || f.name}</TD>
                      <TD className="text-slate-400">{f.category || '—'}</TD>
                      <TD><Badge tone={supportTone(f.support)}>{f.support || '—'}</Badge></TD>
                      <TD className="max-w-md text-slate-400">{f.notes || '—'}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState title="No features returned" />
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
