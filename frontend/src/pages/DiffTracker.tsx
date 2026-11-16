import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { checkeast } from '@/lib/endpoints'
import { PageHeader, Card } from '@/components/ui/primitives'
import { StoredDiffsView } from '@/components/StoredDiffsView'
import { DiffGroupsView } from '@/components/DiffGroupsView'
import { formatTimestamp } from '@/lib/format'

type View = 'list' | 'groups'

/**
 * Dashboard for configuration diffs archived to S3 by /checkeast.
 * "List" shows every diff; "Grouped" collapses devices with an identical diff
 * into one group so a shared change can be reviewed once and deployed at once.
 */
export function DiffTracker() {
  const [view, setView] = useState<View>('list')

  // Shares the ['checkeast-runs',''] cache entry with the views below.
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
      <PageHeader
        title="Diff Tracker"
        description="Configuration diffs archived to S3"
        actions={<ViewToggle view={view} onChange={setView} />}
      />

      {showStats && (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <StatTile label="Archived diffs" value={diffs.length} />
          <StatTile label="Devices covered" value={devices} />
          <StatTile label="Latest" value={formatTimestamp(latest)} />
        </div>
      )}

      {view === 'list' ? <StoredDiffsView showFilters /> : <DiffGroupsView />}
    </div>
  )
}

function ViewToggle({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-ink-600 p-0.5 text-sm">
      {(['list', 'groups'] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={
            'rounded-md px-3 py-1 transition-colors ' +
            (view === v ? 'bg-accent/15 text-accent' : 'text-slate-400 hover:text-slate-200')
          }
        >
          {v === 'list' ? 'List' : 'Grouped'}
        </button>
      ))}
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
