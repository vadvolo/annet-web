import { useMemo, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { checkeast } from '@/lib/endpoints'
import { PageHeader, Card } from '@/components/ui/primitives'
import { StoredDiffsView } from '@/components/StoredDiffsView'
import { formatTimestamp } from '@/lib/format'

/**
 * Dashboard listing every configuration diff archived to S3 by /checkeast.
 * Rows open the full diff; the summary tiles give an at-a-glance overview.
 */
export function DiffTracker() {
  // Shares the ['checkeast-runs',''] cache entry with StoredDiffsView below, so
  // this does not trigger a second request.
  const { data } = useQuery({
    queryKey: ['checkeast-runs', ''],
    queryFn: ({ signal }) => checkeast.runs(undefined, signal),
  })

  const diffs = data?.diffs ?? []
  const { devices, latest } = useMemo(() => {
    const hosts = new Set(diffs.map((d) => d.host))
    return { devices: hosts.size, latest: diffs[0]?.timestamp || diffs[0]?.last_modified }
  }, [diffs])

  const showStats = data?.enabled !== false && diffs.length > 0

  return (
    <div>
      <PageHeader title="Diff Tracker" description="Configuration diffs archived to S3" />

      {showStats && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <StatTile label="Archived diffs" value={diffs.length} />
          <StatTile label="Devices covered" value={devices} />
          <StatTile label="Latest" value={formatTimestamp(latest)} />
        </div>
      )}

      <StoredDiffsView showFilters />
    </div>
  )
}

function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="px-5 py-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-50">{value}</p>
    </Card>
  )
}
