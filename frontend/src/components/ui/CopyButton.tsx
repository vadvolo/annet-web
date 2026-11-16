import type { MouseEvent } from 'react'
import { copyText } from '@/lib/clipboard'
import { useToast } from './Toast'

/**
 * Small inline copy-to-clipboard icon button. Stops click propagation so it can
 * live inside a clickable table row without triggering the row action.
 */
export function CopyButton({ value, title, className }: { value: string; title?: string; className?: string }) {
  const toast = useToast()
  const onClick = async (e: MouseEvent) => {
    e.stopPropagation()
    const ok = await copyText(value)
    if (ok) toast.success(`Copied: ${value}`)
    else toast.error('Clipboard unavailable')
  }
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? `Copy ${value}`}
      aria-label="Copy"
      className={className ?? 'inline-flex shrink-0 items-center rounded p-0.5 text-slate-500 opacity-70 transition hover:bg-ink-700 hover:text-slate-200 hover:opacity-100'}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
    </button>
  )
}
