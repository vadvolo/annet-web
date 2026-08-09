import { useState } from 'react'
import { cn } from './cn'
import { Button } from './primitives'

export function CodeBlock({
  content,
  className,
  maxHeight = '28rem',
  emptyLabel = '(no output)',
}: {
  content: string
  className?: string
  maxHeight?: string
  emptyLabel?: string
}) {
  const [copied, setCopied] = useState(false)
  const text = content ?? ''

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className={cn('group relative', className)}>
      {text.trim().length > 0 && (
        <Button
          size="sm"
          variant="ghost"
          onClick={copy}
          className="absolute right-2 top-2 z-10 opacity-0 transition-opacity group-hover:opacity-100"
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
      )}
      <pre
        className="overflow-auto rounded-lg border border-ink-700 bg-ink-950/80 p-4 font-mono text-xs leading-relaxed text-slate-300"
        style={{ maxHeight }}
      >
        {text.trim().length > 0 ? text : <span className="text-slate-600">{emptyLabel}</span>}
      </pre>
    </div>
  )
}
