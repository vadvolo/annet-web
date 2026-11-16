type Tone = 'ok' | 'warn' | 'error' | 'neutral' | 'info'

export function containerTone(status: string): Tone {
  const s = status.toLowerCase()
  if (s === 'running') return 'ok'
  if (s === 'restarting' || s === 'created' || s === 'paused') return 'warn'
  if (s === 'exited' || s === 'dead' || s === '') return 'error'
  return 'neutral'
}

export function interfaceTone(status: string): Tone {
  const s = status.toLowerCase()
  if (s === 'up') return 'ok'
  if (s === 'down') return 'error'
  return 'neutral'
}

export function formatTimestamp(value?: string): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString()
}

/** Human-readable byte size (e.g. 1536 → "1.5 KB"). */
export function formatBytes(n?: number): string {
  if (!n || n <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let v = n
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

/** Parses a comma/space separated list into trimmed, non-empty tokens. */
export function parseList(input: string): string[] {
  return input
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Normalizes a device's aliases into a string[], regardless of whether the API
 * returns an array or a comma/space separated string. Excludes the hostname
 * itself so callers only see the *additional* names.
 */
export function deviceAliases(device: { hostname: string; aliases?: string[] | string }): string[] {
  const raw = device.aliases
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? parseList(raw) : []
  return list.map((s) => s.trim()).filter((s) => s && s !== device.hostname)
}
