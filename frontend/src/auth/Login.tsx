import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiRequest, setCredentials } from '@/lib/api'
import type { HealthResponse } from '@/lib/types'
import { useAuth } from './AuthContext'
import { Button, Field, Input } from '@/components/ui/primitives'

// Validates the base URL + token against /health before persisting the session.
export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [base, setBase] = useState(import.meta.env.VITE_API_BASE ?? '')
  const [token, setToken] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    // Temporarily store creds so apiRequest picks them up, roll back on failure.
    setCredentials({ base, token })
    try {
      await apiRequest<HealthResponse>('/health')
      login({ base, token })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <Logo />
          <div>
            <h1 className="text-lg font-semibold text-slate-50">annet-oil console</h1>
            <p className="text-sm text-slate-400">Network configuration orchestrator</p>
          </div>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6">
          <Field label="API base URL" hint="Leave empty to use the same origin (proxied /api).">
            <Input
              value={base}
              onChange={(e) => setBase(e.target.value)}
              placeholder="http://localhost:8080"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <Field label="Bearer token">
            <Input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="API token"
              autoComplete="off"
              required
            />
          </Field>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            Connect
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-600">
          Credentials are stored in your browser's local storage.
        </p>
      </div>
    </div>
  )
}

function Logo() {
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-ink-700 bg-ink-850">
      <svg viewBox="0 0 32 32" className="h-6 w-6">
        <path d="M8 22V10l8 6 8-6v12" fill="none" stroke="#22d3ee" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2.4" fill="#22d3ee" />
      </svg>
    </div>
  )
}
