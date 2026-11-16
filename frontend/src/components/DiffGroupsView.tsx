import { useMemo, useState } from 'react'
import { useQueries, useQuery, useMutation } from '@tanstack/react-query'
import { checkeast, inventory, runConfigCommand } from '@/lib/endpoints'
import type { CommandResponse, StoredDiff } from '@/lib/types'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorPanel,
  Field,
  Input,
  LoadingPanel,
} from '@/components/ui/primitives'
import { Modal } from '@/components/ui/Modal'
import { DiffViewer } from '@/components/ui/DiffViewer'
import { CommandResults } from '@/components/CommandResults'
import { useToast } from '@/components/ui/Toast'
import { ApiError } from '@/lib/api'
import { deviceAliases, formatTimestamp, parseList } from '@/lib/format'
import { IconRocket } from '@/components/icons'

/**
 * Groups devices by *identical* pending diff so one review covers the whole set
 * and it can be rolled out in a single deploy. Example: a central name-server
 * generator change produces the same hunk on every device — one group, deploy
 * once.
 *
 * Source is the latest S3-archived diff per host (checkeast). The per-device
 * header (`# ---- <host>.cfg ----`) is stripped before hashing so "same change,
 * different device" collapses into one group.
 */
export function DiffGroupsView() {
  const runsQ = useQuery({
    queryKey: ['checkeast-runs', ''],
    queryFn: ({ signal }) => checkeast.runs(undefined, signal),
  })
  const invQ = useQuery({
    queryKey: ['inventory', {}],
    queryFn: ({ signal }) => inventory.list({}, signal),
  })

  // Latest archived diff per host (newest timestamp wins), keeping only
  // non-empty diffs — a size-0 archive means "no pending change", so there is
  // nothing to group or deploy and no reason to fetch its body.
  const latest = useMemo(() => {
    const byHost = new Map<string, StoredDiff>()
    for (const d of runsQ.data?.diffs ?? []) {
      const prev = byHost.get(d.host)
      if (!prev || ts(d) > ts(prev)) byHost.set(d.host, d)
    }
    return [...byHost.values()].filter((d) => (d.size ?? 0) > 0)
  }, [runsQ.data])

  // Fetch the diff body for each host's latest diff (one object per host).
  const contentQs = useQueries({
    queries: latest.map((d) => ({
      queryKey: ['checkeast-object', d.key] as const,
      queryFn: ({ signal }: { signal?: AbortSignal }): Promise<string> => checkeast.object(d.key, signal),
    })),
  })
  const loaded = contentQs.filter((q) => q.isSuccess).length

  // host key -> canonical inventory hostname (archives are keyed by ip/alias).
  const canonicalOf = useMemo(() => {
    const m = new Map<string, string>()
    for (const dev of invQ.data?.devices ?? []) {
      m.set(dev.hostname.toLowerCase(), dev.hostname)
      if (dev.ip) m.set(String(dev.ip).toLowerCase(), dev.hostname)
      for (const a of deviceAliases(dev)) m.set(a.toLowerCase(), dev.hostname)
    }
    return (host: string) => m.get(host.toLowerCase()) ?? host
  }, [invQ.data])

  const groups = useMemo(() => {
    const map = new Map<string, DiffGroup>()
    latest.forEach((d, i) => {
      const q = contentQs[i]
      if (!q || !q.isSuccess) return
      const data: string = q.data
      const raw = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
      const normalized = normalizeDiff(raw)
      if (!normalized) return // empty / no-change diff
      const key = hash(normalized)
      let g = map.get(key)
      if (!g) {
        g = { key, sample: raw, members: [], latestTs: '' }
        map.set(key, g)
      }
      g.members.push({ host: d.host, canonical: canonicalOf(d.host), ts: ts(d) })
      if (!g.latestTs || ts(d) > g.latestTs) g.latestTs = ts(d)
    })
    return [...map.values()].sort((a, b) => b.members.length - a.members.length)
  }, [latest, contentQs, canonicalOf])

  if (runsQ.isLoading) return <Card><LoadingPanel label="Loading diffs…" /></Card>
  if (runsQ.isError)
    return (
      <Card>
        <div className="p-4">
          <ErrorPanel message={(runsQ.error as Error).message} />
        </div>
      </Card>
    )
  if (runsQ.data && !runsQ.data.enabled)
    return (
      <Card>
        <EmptyState
          title="Diff archival is disabled"
          description="Enable checkeast.s3 in the annet-oil config and run a diff to populate groups."
        />
      </Card>
    )
  if (latest.length === 0)
    return (
      <Card>
        <EmptyState title="No stored diffs" description="Run a diff via checkeast to populate groups." />
      </Card>
    )

  const stillLoading = loaded < latest.length

  return (
    <div className="space-y-4">
      <Card className="flex items-center justify-between px-5 py-3 text-sm">
        <span className="text-slate-300">
          <span className="font-semibold text-slate-100">{groups.length}</span> group
          {groups.length === 1 ? '' : 's'} across{' '}
          <span className="font-semibold text-slate-100">{latest.length}</span> device
          {latest.length === 1 ? '' : 's'}
        </span>
        {stillLoading && <span className="text-xs text-slate-500">loading diffs… {loaded}/{latest.length}</span>}
      </Card>

      {groups.map((g) => (
        <GroupCard key={g.key} group={g} />
      ))}

      {!stillLoading && groups.length === 0 && (
        <Card>
          <EmptyState title="No pending changes" description="Every device's latest diff is empty." />
        </Card>
      )}
    </div>
  )
}

function GroupCard({ group }: { group: DiffGroup }) {
  const [open, setOpen] = useState(group.members.length > 1)
  const [deploy, setDeploy] = useState(false)
  const members = group.members.map((m) => m.canonical)

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Badge tone={group.members.length > 1 ? 'info' : 'neutral'}>
              {group.members.length} device{group.members.length === 1 ? '' : 's'}
            </Badge>
            <span className="text-sm font-normal text-slate-400">identical diff</span>
          </span>
        }
        subtitle={`latest ${formatTimestamp(group.latestTs)}`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => setOpen((v) => !v)}>
              {open ? 'Hide diff' : 'Show diff'}
            </Button>
            <Button variant="primary" onClick={() => setDeploy(true)}>
              <IconRocket className="h-4 w-4" />
              Deploy group
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap gap-1.5 border-b border-ink-700/70 p-4">
        {group.members.map((m) => (
          <span
            key={m.host}
            title={m.canonical !== m.host ? m.host : undefined}
            className="rounded-md border border-ink-600 bg-ink-850 px-2 py-0.5 font-mono text-xs text-slate-300"
          >
            {m.canonical}
          </span>
        ))}
      </div>
      {open && (
        <div className="p-4">
          <DiffViewer content={group.sample} maxHeight="24rem" />
        </div>
      )}
      <DeployGroupModal
        open={deploy}
        onClose={() => setDeploy(false)}
        members={members}
        count={group.members.length}
      />
    </Card>
  )
}

function DeployGroupModal({
  open,
  onClose,
  members,
  count,
}: {
  open: boolean
  onClose: () => void
  members: string[]
  count: number
}) {
  const toast = useToast()
  const [genInput, setGenInput] = useState('')
  const [exclInput, setExclInput] = useState('')
  const [dryRun, setDryRun] = useState(true)
  const [result, setResult] = useState<CommandResponse | null>(null)

  const m = useMutation({
    mutationFn: () => {
      const generators = parseList(genInput)
      const exclude = parseList(exclInput)
      return runConfigCommand('deploy', {
        filters: members,
        dry_run: dryRun,
        ...(generators.length ? { generators } : {}),
        ...(exclude.length ? { exclude_generators: exclude } : {}),
      })
    },
    onSuccess: (res) => {
      setResult(res)
      if (res.success) toast.success(dryRun ? 'Dry-run completed' : 'Deploy completed')
      else toast.error('Deploy finished with errors')
    },
    onError: (e) => toast.error(e instanceof ApiError || e instanceof Error ? e.message : 'Deploy failed'),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      className="max-w-3xl"
      title={`Deploy group — ${count} device${count === 1 ? '' : 's'}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button variant={dryRun ? 'primary' : 'danger'} loading={m.isPending} onClick={() => m.mutate()}>
            {dryRun ? 'Run dry-run' : 'Deploy for real'}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-slate-300">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Generators (-g)" hint="Only these. Empty = all in the diff.">
            <Input
              value={genInput}
              onChange={(e) => setGenInput(e.target.value)}
              placeholder="name-server"
              className="font-mono"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <Field label="Exclude generators (-G)" hint="Skip these.">
            <Input
              value={exclInput}
              onChange={(e) => setExclInput(e.target.value)}
              placeholder="acl"
              className="font-mono"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        </div>
        <div className="max-h-28 overflow-auto rounded-lg border border-ink-700 bg-ink-850 p-2 font-mono text-xs text-slate-400">
          {members.join('  ')}
        </div>
        <label className="flex items-start gap-3 rounded-lg border border-ink-700 bg-ink-850 p-3">
          <input
            type="checkbox"
            checked={dryRun}
            onChange={(e) => setDryRun(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-cyan-400"
          />
          <span>
            <span className="block font-medium text-slate-100">Dry run</span>
            <span className="block text-xs text-slate-400">Preview across all {count} devices without committing.</span>
          </span>
        </label>
        {!dryRun && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-200">
            This pushes configuration to {count} live device{count === 1 ? '' : 's'} at once.
          </p>
        )}
        {result && <CommandResults response={result} />}
      </div>
    </Modal>
  )
}

interface DiffGroup {
  key: string
  sample: string // original (un-normalized) diff text, for display
  members: { host: string; canonical: string; ts: string }[]
  latestTs: string
}

function ts(d: StoredDiff): string {
  return d.timestamp || d.last_modified || ''
}

/**
 * Strip per-device noise so the same logical change hashes identically across
 * devices: the annet section header `# ---- <host>.cfg ----`, trailing
 * whitespace, and surrounding blank lines.
 */
function normalizeDiff(raw: string): string {
  return raw
    .split('\n')
    .filter((l) => !/^#\s*-+.*\.cfg\s*-+\s*$/.test(l))
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .trim()
}

// djb2 — cheap, stable grouping key (not security-sensitive).
function hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
