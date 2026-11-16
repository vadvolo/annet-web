// Client for the orion-netvars ("nethub") service, proxied same-origin at
// /netvars (vite dev + nginx both strip the prefix -> {service}/api/v1/...).

export interface NetvarsSelector {
  hostname?: string
  ip?: string
  vendor?: string
  platform?: string
  model?: string
  role?: string
  site?: string
}

async function nv<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/netvars/api/v1${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`netvars ${path}: ${res.status} ${body}`.trim())
  }
  return res.json() as Promise<T>
}

export const netvars = {
  // Common (site-wide) vars: domain, name/ntp servers, …
  common: (signal?: AbortSignal) =>
    nv<{ common: Record<string, unknown> }>('/common', { signal }).then((r) => r.common ?? {}),

  // Fully merged effective var set for one device (global→vendor→…→host→overlay).
  deviceVars: (sel: NetvarsSelector, signal?: AbortSignal) =>
    nv<{ resolved?: { vars?: Record<string, unknown> } }>('/device-vars', {
      method: 'POST',
      body: JSON.stringify({
        hostname: '', ip: '', vendor: '', platform: '', model: '', role: '', site: '', ...sel,
      }),
      signal,
    }).then((r) => r.resolved?.vars ?? {}),

  // B2B services attached to a device (by any endpoint).
  deviceServices: (device: string, signal?: AbortSignal) =>
    nv<{ b2b: unknown[] }>(`/device-services?device=${encodeURIComponent(device)}`, { signal }).then(
      (r) => r.b2b ?? [],
    ),
}
