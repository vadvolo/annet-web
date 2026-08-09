import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="font-mono text-5xl font-semibold text-ink-600">404</p>
      <p className="text-sm text-slate-400">This page does not exist.</p>
      <Link to="/" className="link text-sm">Back to dashboard</Link>
    </div>
  )
}
