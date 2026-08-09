import { useMemo, useState } from 'react'
import { cn } from './cn'
import { Button } from './primitives'

type LineKind = 'add' | 'del' | 'meta' | 'context'

function classify(line: string): LineKind {
  const t = line.trimStart()
  if (t.startsWith('+')) return 'add'
  if (t.startsWith('-')) return 'del'
  // annet/diff headers and section markers.
  if (/^(@@|===|---|\+\+\+|diff|#|!)/.test(t)) return 'meta'
  return 'context'
}

const lineClasses: Record<LineKind, string> = {
  add: 'bg-emerald-500/10 text-emerald-300',
  del: 'bg-rose-500/10 text-rose-300',
  meta: 'text-cyan-300',
  context: 'text-slate-400',
}

/** Renders annet diff text with +/- coloring and add/remove counts. */
export function DiffViewer({ content, maxHeight = '32rem' }: { content: string; maxHeight?: string }) {
  const [copied, setCopied] = useState(false)
  const text = (content ?? '').replace(/\s+$/, '')

  const { lines, added, removed } = useMemo(() => {
    const raw = text.length ? text.split('\n') : []
    let a = 0
    let r = 0
    const parsed = raw.map((line) => {
      const kind = classify(line)
      if (kind === 'add') a++
      else if (kind === 'del') r++
      return { line, kind }
    })
    return { lines: parsed, added: a, removed: r }
  }, [text])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }

  if (!text.length) {
    return (
      <div className="rounded-lg border border-ink-700 bg-ink-950/80 px-4 py-6 text-center text-sm text-slate-500">
        No differences — configuration is in sync.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-ink-700">
      <div className="flex items-center justify-between border-b border-ink-700 bg-ink-850 px-3 py-2 text-xs">
        <div className="flex items-center gap-3 font-mono">
          <span className="text-emerald-400">+{added}</span>
          <span className="text-rose-400">−{removed}</span>
        </div>
        <Button size="sm" variant="ghost" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <div className="overflow-auto bg-ink-950/80 font-mono text-xs leading-relaxed" style={{ maxHeight }}>
        {lines.map(({ line, kind }, i) => (
          <div key={i} className={cn('flex px-3', lineClasses[kind])}>
            <span className="mr-3 w-8 shrink-0 select-none text-right text-slate-600">{i + 1}</span>
            <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
