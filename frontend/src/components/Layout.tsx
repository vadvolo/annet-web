import { useState, type ComponentType, type SVGProps } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthContext'
import { health } from '@/lib/endpoints'
import { Button, StatusDot } from './ui/primitives'
import { cn } from './ui/cn'
import {
  IconArchive,
  IconAudit,
  IconPulse,
  IconContainers,
  IconHeartbeat,
  IconDashboard,
  IconDiff,
  IconDocs,
  IconFeature,
  IconInventory,
  IconLogout,
  IconRouting,
  IconTopology,
} from './icons'

interface NavEntry {
  to: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  end?: boolean
}

const NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, end: true },
  { to: '/inventory', label: 'Inventory', icon: IconInventory },
  { to: '/availability', label: 'Availability', icon: IconHeartbeat },
  { to: '/diff', label: 'Diff & Deploy', icon: IconDiff },
  { to: '/diff-tracker', label: 'Diff Tracker', icon: IconArchive },
  { to: '/audit', label: 'Audit Log', icon: IconAudit },
  { to: '/audit-dashboard', label: 'Audit Dashboard', icon: IconPulse },
  { to: '/topology', label: 'Topology', icon: IconTopology },
  { to: '/featureset', label: 'Feature Set', icon: IconFeature },
  { to: '/containers', label: 'Containers', icon: IconContainers },
  { to: '/routing', label: 'Routing', icon: IconRouting },
  { to: '/vars', label: 'Config Vars', icon: IconFeature },
  { to: '/docs', label: 'Docs', icon: IconDocs },
]

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-ink-950">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 w-60 shrink-0 border-r border-ink-800 bg-ink-900/80 backdrop-blur transition-transform lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <Brand />
        <nav className="space-y-1 px-3 py-4">
          {NAV.map((entry) => (
            <NavLink
              key={entry.to}
              to={entry.to}
              end={entry.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent/10 text-accent'
                    : 'text-slate-400 hover:bg-ink-800 hover:text-slate-100',
                )
              }
            >
              <entry.icon className="h-[18px] w-[18px]" />
              {entry.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onToggleMenu={() => setMobileOpen((v) => !v)} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-3 border-b border-ink-800 px-5 py-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-700 bg-ink-850">
        <svg viewBox="0 0 32 32" className="h-5 w-5">
          <path d="M8 22V10l8 6 8-6v12" fill="none" stroke="#22d3ee" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="16" cy="16" r="2.4" fill="#22d3ee" />
        </svg>
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-50">annet-oil</p>
        <p className="text-xs text-slate-500">console</p>
      </div>
    </div>
  )
}

function Topbar({ onToggleMenu }: { onToggleMenu: () => void }) {
  const { base, logout } = useAuth()
  const navigate = useNavigate()

  const { data, isError, isLoading } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => health.extended(signal),
    refetchInterval: 30_000,
  })

  const tone = isLoading ? 'neutral' : isError ? 'error' : data?.status === 'ok' ? 'ok' : 'warn'
  const label = isLoading ? 'checking' : isError ? 'unreachable' : (data?.status ?? 'unknown')

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-ink-800 bg-ink-950/80 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button onClick={onToggleMenu} className="rounded-lg p-2 text-slate-400 hover:bg-ink-800 lg:hidden" aria-label="Toggle menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <div className="flex items-center gap-2 text-sm">
        <StatusDot tone={tone} pulse={tone === 'ok'} />
        <span className="text-slate-300">API {label}</span>
        {data?.version && <span className="hidden text-slate-600 sm:inline">v{data.version}</span>}
      </div>

      <div className="ml-auto flex items-center gap-3">
        <span className="hidden max-w-[220px] truncate font-mono text-xs text-slate-500 md:inline">
          {base || 'same origin'}
        </span>
        <Button size="sm" variant="ghost" onClick={handleLogout}>
          <IconLogout className="h-4 w-4" />
          Logout
        </Button>
      </div>
    </header>
  )
}
