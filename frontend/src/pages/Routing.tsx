import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { containers, routing } from '@/lib/endpoints'
import { PageHeader, Card, CardHeader, Button, Input, Select, Field, LoadingPanel, ErrorPanel, EmptyState } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { IconSearch } from '@/components/icons'
import { useToast } from '@/components/ui/Toast'

export function Routing() {
  const toast = useToast()
  const qc = useQueryClient()

  const routesQ = useQuery({ queryKey: ['routing'], queryFn: ({ signal }) => routing.list(signal) })
  const contQ = useQuery({ queryKey: ['containers'], queryFn: ({ signal }) => containers.list(signal) })

  const [hostname, setHostname] = useState('')
  const [container, setContainer] = useState('')
  const [search, setSearch] = useState('')

  const invalidate = () => qc.invalidateQueries({ queryKey: ['routing'] })

  const addM = useMutation({
    mutationFn: () => routing.add({ hostname, container }),
    onSuccess: () => {
      toast.success('Route added')
      setHostname('')
      setContainer('')
      invalidate()
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const removeM = useMutation({
    mutationFn: (host: string) => routing.remove(host),
    onSuccess: () => {
      toast.success('Route removed')
      invalidate()
    },
    onError: (e) => toast.error((e as Error).message),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!hostname.trim() || !container) {
      toast.error('Hostname and container are required')
      return
    }
    addM.mutate()
  }

  const allEntries = Object.entries(routesQ.data ?? {})
  const entries = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return allEntries
    return allEntries.filter(([host, cont]) => `${host} ${cont}`.toLowerCase().includes(q))
  }, [allEntries, search])
  const containerNames = Object.values(contQ.data ?? {}).map((c) => c.name)

  return (
    <div>
      <PageHeader title="Routing" description="Map hostnames to specific annet containers." />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Add route" />
          <form onSubmit={submit} className="space-y-4 p-4">
            <Field label="Hostname">
              <Input value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="sw1.example.com" className="font-mono" />
            </Field>
            <Field label="Container">
              <Select value={container} onChange={(e) => setContainer(e.target.value)}>
                <option value="">Select container…</option>
                {containerNames.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Button type="submit" variant="primary" loading={addM.isPending} className="w-full">Add route</Button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Routes"
            subtitle={search.trim() ? `${entries.length} of ${allEntries.length} mapping(s)` : `${allEntries.length} mapping(s)`}
            action={
              <div className="relative w-56">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search host / container…" className="h-9 pl-9" />
              </div>
            }
          />
          {routesQ.isLoading && <LoadingPanel />}
          {routesQ.isError && <div className="p-4"><ErrorPanel message={(routesQ.error as Error).message} /></div>}
          {routesQ.data && allEntries.length === 0 && <EmptyState title="No routes defined" description="Hosts fall back to the default container." />}
          {routesQ.data && allEntries.length > 0 && entries.length === 0 && <EmptyState title="No routes match" description="Adjust the search above." />}
          {entries.length > 0 && (
            <Table>
              <THead>
                <tr><TH>Hostname</TH><TH>Container</TH><TH className="text-right">Actions</TH></tr>
              </THead>
              <TBody>
                {entries.map(([host, cont]) => (
                  <TR key={host}>
                    <TD className="font-mono text-slate-100">{host}</TD>
                    <TD className="font-mono text-slate-300">{cont}</TD>
                    <TD className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeM.mutate(host)}
                        loading={removeM.isPending && removeM.variables === host}
                        className="text-rose-300 hover:bg-rose-500/10"
                      >
                        Remove
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>
    </div>
  )
}
