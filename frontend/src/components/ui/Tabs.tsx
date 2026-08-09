import type { ReactNode } from 'react'
import { cn } from './cn'

export interface TabItem {
  key: string
  label: ReactNode
}

export function Tabs({
  items,
  active,
  onChange,
}: {
  items: TabItem[]
  active: string
  onChange: (key: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-ink-700">
      {items.map((item) => {
        const isActive = item.key === active
        return (
          <button
            key={item.key}
            onClick={() => onChange(item.key)}
            className={cn(
              'relative -mb-px rounded-t-lg px-4 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'text-accent'
                : 'text-slate-400 hover:text-slate-200',
            )}
          >
            {item.label}
            {isActive && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" />}
          </button>
        )
      })}
    </div>
  )
}
