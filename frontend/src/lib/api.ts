// Thin fetch client for the annet-oil REST API.
//
// Configuration (base URL + bearer token) lives in localStorage and is managed
// by the auth layer. The client is intentionally dependency-free.

const BASE_KEY = 'annet-oil.base'
const TOKEN_KEY = 'annet-oil.token'

// Default base: same-origin (nginx / vite proxy forwards /api to the backend).
// Can be overridden at build time with VITE_API_BASE or at runtime via login.
const DEFAULT_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || ''

export interface ApiCredentials {
  base: string
  token: string
}

export function getCredentials(): ApiCredentials {
  return {
    base: localStorage.getItem(BASE_KEY) ?? DEFAULT_BASE,
    token: localStorage.getItem(TOKEN_KEY) ?? '',
  }
}

export function setCredentials(creds: ApiCredentials): void {
  localStorage.setItem(BASE_KEY, creds.base.replace(/\/$/, ''))
  localStorage.setItem(TOKEN_KEY, creds.token)
}

export function clearCredentials(): void {
  localStorage.removeItem(BASE_KEY)
  localStorage.removeItem(TOKEN_KEY)
}

export function hasToken(): boolean {
  return Boolean(localStorage.getItem(TOKEN_KEY))
}

export class ApiError extends Error {
  status: number
  body: string
  constructor(status: number, message: string, body = '') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

// Emitted on 401 so the auth layer can force a logout.
export const AUTH_ERROR_EVENT = 'annet-oil:unauthorized'

const API_PREFIX = '/api/v0'

interface RequestOptions {
  method?: string
  query?: Record<string, string | number | boolean | undefined | null>
  body?: unknown
  signal?: AbortSignal
}

function buildUrl(base: string, path: string, query?: RequestOptions['query']): string {
  const cleanBase = base.replace(/\/$/, '')
  const url = `${cleanBase}${API_PREFIX}${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { base, token } = getCredentials()
  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`

  const init: RequestInit = {
    method: opts.method ?? 'GET',
    headers,
    signal: opts.signal,
  }

  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(opts.body)
  }

  let res: Response
  try {
    res = await fetch(buildUrl(base, path, opts.query), init)
  } catch (err) {
    // Network-level failure (CORS, DNS, connection refused, aborted).
    if ((err as Error).name === 'AbortError') throw err
    throw new ApiError(0, `Network error: cannot reach API at ${base || 'same origin'}`)
  }

  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent(AUTH_ERROR_EVENT))
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let message = text
    try {
      const parsed = JSON.parse(text)
      message = parsed.error || parsed.message || text
    } catch {
      /* plain-text error body */
    }
    throw new ApiError(res.status, message || `Request failed (${res.status})`, text)
  }

  if (res.status === 204) return undefined as T
  const contentType = res.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    return (await res.json()) as T
  }
  return (await res.text()) as unknown as T
}
