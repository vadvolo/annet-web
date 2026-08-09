import { useState } from 'react'
import type { CommandResponse, HostResult } from '@/lib/types'
import { Badge } from './ui/primitives'
import { CodeBlock } from './ui/CodeBlock'
import { DiffViewer } from './ui/DiffViewer'
import { cn } from './ui/cn'

/**
 * Renders a CommandResponse (gen / diff / patch / deploy) as an expandable
 * per-host breakdown. When `diff` is true, stdout is rendered with the diff
 * colorizer.
 */
export function CommandResults({ response, diff = false }: { response: CommandResponse; diff?: boolean }) {
  const hosts = Object.entries(response.results ?? {})

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={response.success ? 'ok' : 'error'}>{response.success ? 'success' : 'failed'}</Badge>
        <span className="text-slate-400">
          {response.success_hosts}/{response.total_hosts} hosts ok
        </span>
        {response.failed_hosts > 0 && <span className="text-rose-400">{response.failed_hosts} failed</span>}
      </div>

      {response.error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {response.error}
        </div>
      )}

      {hosts.length === 0 && !response.error && (
        <p className="text-sm text-slate-500">No per-host results returned.</p>
      )}

      {hosts.map(([host, result]) => (
        <HostResultRow key={host} host={host} result={result} diff={diff} />
      ))}
    </div>
  )
}

function HostResultRow({ host, result, diff }: { host: string; result: HostResult; diff: boolean }) {
  const failed = result.exit_code !== 0 || Boolean(result.error)
  const [open, setOpen] = useState(!diff || failed)

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700 bg-ink-900/40">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-ink-800/50"
      >
        <div className="flex items-center gap-3">
          <span className={cn('text-slate-500 transition-transform', open && 'rotate-90')}>▶</span>
          <span className="font-mono text-sm text-slate-100">{host}</span>
          <Badge tone={failed ? 'error' : 'ok'}>exit {result.exit_code}</Badge>
          {result.container && <span className="text-xs text-slate-500">{result.container}</span>}
        </div>
        {result.duration && <span className="text-xs text-slate-500">{result.duration}</span>}
      </button>

      {open && (
        <div className="space-y-3 border-t border-ink-700 px-4 py-3">
          {result.error && (
            <div className="rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {result.error}
            </div>
          )}
          {diff ? (
            <DiffViewer content={result.stdout} />
          ) : (
            result.stdout.trim() && <CodeBlock content={result.stdout} />
          )}
          {result.stderr.trim() && (
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-amber-400/80">stderr</p>
              <CodeBlock content={result.stderr} maxHeight="16rem" />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
