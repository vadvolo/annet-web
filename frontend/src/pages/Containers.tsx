import { useQuery } from '@tanstack/react-query'
import { containers } from '@/lib/endpoints'
import { PageHeader, Card, Badge, StatusDot, LoadingPanel, ErrorPanel, EmptyState, Button } from '@/components/ui/primitives'
import { Table, THead, TH, TBody, TR, TD } from '@/components/ui/Table'
import { containerTone } from '@/lib/format'
import { IconRefresh } from '@/components/icons'

export function Containers() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['containers'],
    queryFn: ({ signal }) => containers.list(signal),
    refetchInterval: 15_000,
  })

  const list = Object.values(data ?? {})

  return (
    <div>
      <PageHeader
        title="Containers"
        description="annet backend containers orchestrated by annet-oil."
        actions={
          <Button variant="secondary" onClick={() => refetch()} loading={isFetching}>
            <IconRefresh className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <Card>
        {isLoading && <LoadingPanel />}
        {isError && <div className="p-4"><ErrorPanel message={(error as Error).message} /></div>}
        {data && list.length === 0 && <EmptyState title="No containers reported" />}
        {list.length > 0 && (
          <Table>
            <THead>
              <tr>
                <TH>Name</TH>
                <TH>Container</TH>
                <TH>Status</TH>
                <TH>Default</TH>
                <TH>Description</TH>
                <TH>Error</TH>
              </tr>
            </THead>
            <TBody>
              {list.map((c) => (
                <TR key={c.name}>
                  <TD className="font-mono text-slate-100">{c.name}</TD>
                  <TD className="font-mono text-slate-400">{c.container_name || '—'}</TD>
                  <TD>
                    <span className="inline-flex items-center gap-2">
                      <StatusDot tone={containerTone(c.status)} />
                      <span className="text-slate-200">{c.status || 'unknown'}</span>
                    </span>
                  </TD>
                  <TD>{c.default ? <Badge tone="info">default</Badge> : '—'}</TD>
                  <TD className="text-slate-400">{c.description || '—'}</TD>
                  <TD className="text-rose-300/80">{c.error || '—'}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  )
}
