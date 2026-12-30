import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { execute } from '@/lib/endpoints'
import { Button, Card, CardHeader, Input, Badge } from '@/components/ui/primitives'
import { CodeBlock } from '@/components/ui/CodeBlock'
import { IconTerminal } from '@/components/icons'
import { useToast } from '@/components/ui/Toast'
import { ApiError } from '@/lib/api'

interface HistoryItem {
  id: number
  command: string
  output: string
  error?: string
  status: number
}

// Read-only command vocabulary per vendor, used for the vendor-specific
// placeholder, quick chips and the autocomplete dropdown. annet-oil whitelists
// show/display/ping/traceroute and MikroTik print/export/monitor.
interface VendorCommands {
  family: string
  placeholder: string
  vocabulary: string[]
}

function commandsFor(vendor?: string): VendorCommands {
  const v = (vendor ?? '').toLowerCase()
  if (v === 'ros' || v.includes('mikrotik') || v.includes('routeros'))
    return {
      family: 'RouterOS',
      placeholder: '/ip route print',
      vocabulary: [
        '/system resource print',
        '/system identity print',
        '/system clock print',
        '/system routerboard print',
        '/interface print',
        '/interface print stats',
        '/interface ethernet print',
        '/ip address print',
        '/ip route print',
        '/ip arp print',
        '/ip neighbor print',
        '/ip dhcp-server lease print',
        '/ip firewall filter print',
        '/ip firewall nat print',
        '/ipv6 address print',
        '/ipv6 route print',
        '/routing bgp peer print',
        '/routing ospf neighbor print',
        '/interface bridge host print',
        '/log print',
      ],
    }
  if (v.includes('huawei') || v.includes('vrp'))
    return {
      family: 'Huawei VRP',
      placeholder: 'display version',
      vocabulary: [
        'display version',
        'display device',
        'display interface brief',
        'display ip interface brief',
        'display ip routing-table',
        'display arp',
        'display lldp neighbor brief',
        'display bgp peer',
        'display ospf peer',
        'display mac-address',
        'display current-configuration',
        'display clock',
      ],
    }
  if (v.includes('juniper') || v.includes('junos'))
    return {
      family: 'Junos',
      placeholder: 'show version',
      vocabulary: [
        'show version',
        'show chassis hardware',
        'show interfaces terse',
        'show interfaces descriptions',
        'show route',
        'show route summary',
        'show arp',
        'show lldp neighbors',
        'show bgp summary',
        'show ospf neighbor',
        'show ethernet-switching table',
        'show system uptime',
      ],
    }
  if (v.includes('arista') || v.includes('eos'))
    return {
      family: 'Arista EOS',
      placeholder: 'show version',
      vocabulary: [
        'show version',
        'show inventory',
        'show interfaces status',
        'show ip interface brief',
        'show ip route',
        'show ip route summary',
        'show arp',
        'show lldp neighbors',
        'show ip bgp summary',
        'show mac address-table',
        'show running-config',
      ],
    }
  if (v.includes('nokia') || v.includes('sros') || v.includes('timos'))
    return {
      family: 'Nokia SR OS',
      placeholder: 'show version',
      vocabulary: [
        'show version',
        'show system information',
        'show router interface',
        'show router route-table',
        'show router arp',
        'show system lldp neighbor',
        'show router bgp summary',
        'show router ospf neighbor',
        'show port',
      ],
    }
  return {
    family: vendor || 'Cisco-like',
    placeholder: 'show version',
    vocabulary: [
      'show version',
      'show inventory',
      'show ip interface brief',
      'show interfaces status',
      'show ip route',
      'show ip route summary',
      'show ip arp',
      'show cdp neighbors',
      'show lldp neighbors',
      'show ip bgp summary',
      'show mac address-table',
      'show running-config',
    ],
  }
}

export function ExecCommands({ host, vendor }: { host: string; vendor?: string }) {
  const toast = useToast()
  const [command, setCommand] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const counter = useState(() => ({ n: 0 }))[0]
  const { vocabulary, placeholder, family } = commandsFor(vendor)
  const QUICK = vocabulary.slice(0, 6)

  // Autocomplete combobox state.
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)

  const matches = useMemo(() => {
    const q = command.trim().toLowerCase()
    const list = q
      ? vocabulary.filter((c) => c.toLowerCase().includes(q) && c.toLowerCase() !== q)
      : vocabulary
    return list.slice(0, 8)
  }, [command, vocabulary])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const accept = (cmd: string) => {
    setCommand(cmd)
    setOpen(false)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) setOpen(true)
      else if (matches.length) setHighlight((h) => (h + 1) % matches.length)
    } else if (e.key === 'ArrowUp') {
      if (open && matches.length) {
        e.preventDefault()
        setHighlight((h) => (h - 1 + matches.length) % matches.length)
      }
    } else if (e.key === 'Enter') {
      // Accept the highlighted suggestion instead of submitting when open.
      if (open && matches[highlight]) {
        e.preventDefault()
        accept(matches[highlight])
      }
    } else if (e.key === 'Tab') {
      if (open && matches[highlight]) {
        e.preventDefault()
        accept(matches[highlight])
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const run = useMutation({
    mutationFn: (cmd: string) => execute.run({ host, command: cmd }),
    onSuccess: (res, cmd) => {
      setHistory((prev) => [{ id: ++counter.n, command: cmd, output: res.output, error: res.error, status: res.status }, ...prev])
    },
    onError: (e, cmd) => {
      if (e instanceof ApiError && e.status === 403) {
        toast.error('Command not allowed — only read-only commands are permitted')
        setHistory((prev) => [{ id: ++counter.n, command: cmd, output: '', error: e.message, status: -1 }, ...prev])
      } else {
        toast.error((e as Error).message)
      }
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const cmd = command.trim()
    if (!cmd) return
    run.mutate(cmd)
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Exec commands"
          subtitle={
            <span className="flex items-center gap-2">
              Read-only commands · syntax for
              <Badge tone="info">{family}</Badge>
            </span>
          }
        />
        <form onSubmit={submit} className="space-y-3 p-4">
          <div className="flex gap-2">
            <div ref={boxRef} className="relative flex-1">
              <IconTerminal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={command}
                onChange={(e) => {
                  setCommand(e.target.value)
                  setOpen(true)
                  setHighlight(0)
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={onKeyDown}
                placeholder={placeholder}
                className="pl-9 font-mono"
                autoComplete="off"
                spellCheck={false}
                role="combobox"
                aria-expanded={open}
                aria-autocomplete="list"
              />
              {open && matches.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-ink-600 bg-ink-850 py-1 shadow-xl shadow-black/40">
                  {matches.map((m, i) => (
                    <li key={m}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          accept(m)
                        }}
                        onMouseEnter={() => setHighlight(i)}
                        className={
                          'flex w-full items-center px-3 py-1.5 text-left font-mono text-xs ' +
                          (i === highlight ? 'bg-accent/15 text-accent' : 'text-slate-300 hover:bg-ink-800')
                        }
                      >
                        {m}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Button type="submit" variant="primary" loading={run.isPending} disabled={!command.trim()}>
              Run
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => accept(s)}
                className="rounded-full border border-ink-600 px-2.5 py-1 font-mono text-xs text-slate-400 hover:text-slate-200"
              >
                {s}
              </button>
            ))}
          </div>
        </form>
      </Card>

      {history.length === 0 ? (
        <Card>
          <p className="px-5 py-8 text-center text-sm text-slate-500">Command output appears here.</p>
        </Card>
      ) : (
        history.map((item) => (
          <Card key={item.id}>
            <div className="flex items-center justify-between gap-3 border-b border-ink-700 px-4 py-2.5">
              <code className="truncate font-mono text-sm text-slate-100">$ {item.command}</code>
              <Badge tone={item.status === 0 ? 'ok' : 'error'}>status {item.status}</Badge>
            </div>
            <div className="p-4">
              {item.error && (
                <div className="mb-2 rounded border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                  {item.error}
                </div>
              )}
              <CodeBlock content={item.output} />
            </div>
          </Card>
        ))
      )}
    </div>
  )
}
