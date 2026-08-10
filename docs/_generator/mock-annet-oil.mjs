// Dependency-free mock of the annet-oil REST API for UI screenshots.
// Serves /api/v0/* on :8080 with realistic demo data (incl. topology).
import http from 'node:http'

const PORT = 8080
const NOW = '2026-08-09T11:42:18Z'

// ---- Demo inventory --------------------------------------------------------
const DEVICES = [
  { hostname: 'core1.example.com', ip: '10.0.0.1', port: 22, vendor: 'huawei', platform: 'ce6870', description: 'Core switch A', aliases: ['core1'] },
  { hostname: 'core2.example.com', ip: '10.0.0.2', port: 22, vendor: 'huawei', platform: 'ce6870', description: 'Core switch B', aliases: ['core2'] },
  { hostname: 'dist1.example.com', ip: '10.0.1.1', port: 22, vendor: 'arista', platform: '7050x', description: 'Distribution A', aliases: [] },
  { hostname: 'dist2.example.com', ip: '10.0.1.2', port: 22, vendor: 'arista', platform: '7050x', description: 'Distribution B', aliases: [] },
  { hostname: 'edge1.example.com', ip: '10.0.2.1', port: 22, vendor: 'cisco', platform: 'ios', description: 'Edge router', aliases: ['edge1'] },
  { hostname: 'sw-mikrotik1.example.com', ip: '10.0.3.1', port: 22, vendor: 'mikrotik', platform: 'routeros', description: 'Access MikroTik', aliases: ['mikrotik1'] },
]

// ---- Topology store (seeded) ----------------------------------------------
const nodes = new Map()
const edges = new Map()
const N = (host, status, mgmt) => nodes.set(host, { host, status, mgmt_ip: mgmt || '', last_seen: status === 'unknown' ? '0001-01-01T00:00:00Z' : NOW })
const E = (lh, lp, rh, rp, src, status, mgmt) => {
  const key = [lh, lp, rh, rp, src].join('|')
  edges.set(key, { local_host: lh, local_port: lp, remote_host: rh, remote_port: rp, remote_mgmt_ip: mgmt || '', source: src, status, last_seen: NOW })
}

N('core1.example.com', 'up', '10.0.0.1')
N('core2.example.com', 'up', '10.0.0.2')
N('dist1.example.com', 'up', '10.0.1.1')
N('dist2.example.com', 'down', '10.0.1.2')
N('edge1.example.com', 'up', '10.0.2.1')
N('sw-mikrotik1.example.com', 'unknown', '10.0.3.1')

E('core1.example.com', '100GE1/0/1', 'core2.example.com', '100GE1/0/1', 'lldp', 'up', '10.0.0.2')
E('core1.example.com', '100GE1/0/2', 'dist1.example.com', 'Ethernet49', 'lldp', 'up', '10.0.1.1')
E('core1.example.com', '100GE1/0/3', 'dist2.example.com', 'Ethernet49', 'lldp', 'down', '10.0.1.2')
E('core2.example.com', '100GE1/0/2', 'dist1.example.com', 'Ethernet50', 'lldp', 'up', '10.0.1.1')
E('core2.example.com', '100GE1/0/3', 'dist2.example.com', 'Ethernet50', 'lldp', 'down', '10.0.1.2')
E('dist1.example.com', 'Ethernet1', 'edge1.example.com', 'Gi0/0', 'lldp', 'up', '10.0.2.1')
E('dist1.example.com', 'Ethernet2', 'sw-mikrotik1.example.com', 'ether1', 'lldp', 'up', '10.0.3.1')
E('core1.example.com', 'Vlanif10', '10.0.10.254', '', 'ip', 'up', '10.0.10.254')

function fullGraph() {
  return { nodes: [...nodes.values()].sort((a, b) => a.host.localeCompare(b.host)), edges: [...edges.values()] }
}
function subgraph(host, depth) {
  const adj = new Map()
  const link = (a, b) => { if (!a || !b || a === b) return; if (!adj.has(a)) adj.set(a, new Set()); adj.get(a).add(b) }
  for (const e of edges.values()) { link(e.local_host, e.remote_host); link(e.remote_host, e.local_host) }
  const within = new Set([host])
  let frontier = [host]
  for (let d = 0; d < depth; d++) {
    const next = []
    for (const n of frontier) for (const m of adj.get(n) || []) if (!within.has(m)) { within.add(m); next.push(m) }
    if (!next.length) break
    frontier = next
  }
  const outNodes = [...within].map((h) => nodes.get(h) || { host: h, status: 'unknown', mgmt_ip: '', last_seen: '0001-01-01T00:00:00Z' })
  const outEdges = [...edges.values()].filter((e) => within.has(e.local_host) && within.has(e.remote_host))
  return { nodes: outNodes.sort((a, b) => a.host.localeCompare(b.host)), edges: outEdges }
}

// ---- Canned command output -------------------------------------------------
const EXEC_OUTPUT = {
  'display version': `Huawei Versatile Routing Platform Software
VRP (R) software, Version 8.210 (CE6870EI V200R019C10SPC800)
Copyright (C) 2012-2025 Huawei Technologies Co., Ltd.
HUAWEI CE6870-48S6CQ-EI uptime is 214 days, 6 hours, 51 minutes
BKP  version information:
  PCB Version : CE6870EI VER B
  Software Version : VRP (R) Software, Version 8.210`,
  'display interface brief': `PHY: Physical
*down: administratively down
Interface                   PHY   Protocol  InUti OutUti   inErrors  outErrors
100GE1/0/1                  up    up        1.2%   0.9%          0          0
100GE1/0/2                  up    up        3.4%   2.1%          0          0
100GE1/0/3                  down  down         0%     0%          0          0
Vlanif10                    up    up          --     --          0          0
MEth0/0/0                   up    up          --     --          0          0`,
  'display lldp neighbor brief': `Local Interface    Exptime(s) Neighbor Interface   Neighbor Device
100GE1/0/1         111        100GE1/0/1           core2.example.com
100GE1/0/2         108        Ethernet49           dist1.example.com
100GE1/0/3         --         Ethernet49           dist2.example.com`,
}
function execFor(cmd) {
  const key = Object.keys(EXEC_OUTPUT).find((k) => cmd.trim().toLowerCase().startsWith(k))
  if (key) return EXEC_OUTPUT[key]
  return `% Executed: ${cmd}\n(no canned output for this command in the demo backend)`
}

const DIFF_TEXT = `--- running-config
+++ generated-config
@@ interfaces @@
 interface 100GE1/0/2
  description [core1<->dist1]
-  mtu 1500
+  mtu 9216
+  load-interval 30
@@ bgp @@
 bgp 65000
  peer 10.0.0.2 as-number 65000
+  peer 10.0.0.2 description core2
+  peer 10.0.1.1 as-number 65001
+  peer 10.0.1.1 description dist1`

// ---- HTTP helpers ----------------------------------------------------------
function send(res, code, obj) {
  const body = typeof obj === 'string' ? obj : JSON.stringify(obj)
  res.writeHead(code, {
    'Content-Type': typeof obj === 'string' ? 'text/plain' : 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  })
  res.end(body)
}
function readBody(req) {
  return new Promise((resolve) => {
    let d = ''
    req.on('data', (c) => (d += c))
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}) } catch { resolve({}) } })
  })
}
function cmdResponse(hosts, stdout, { container = 'annet-default' } = {}) {
  const results = {}
  for (const h of hosts) results[h] = { container, exit_code: 0, stdout, stderr: '', duration: '1.8s' }
  return { success: true, results, total_hosts: hosts.length, success_hosts: hosts.length, failed_hosts: 0 }
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost')
  const p = u.pathname.replace(/^\/api\/v0/, '')
  const method = req.method

  if (method === 'OPTIONS') return send(res, 204, '')

  // Health / auth
  if (p === '/health') return send(res, 200, { status: 'ok', timestamp: NOW, version: '0.6.1', service: 'annet-oil' })
  if (p === '/health/extended')
    return send(res, 200, {
      status: 'ok', timestamp: NOW, version: '0.6.1', service: 'annet-oil',
      gnetcli: { enabled: true, running: true, grpc_port: '50051', http_port: '8081', status: 'running', error: '', service_info: 'gnetcli v1.4.0' },
      checks: { inventory: { status: 'ok', message: '6 devices loaded' }, containers: { status: 'ok', message: '2 backends up' } },
    })

  if (p === '/inventory') return send(res, 200, { devices: DEVICES, total: DEVICES.length })
  if (p === '/inventory/reload') return send(res, 200, { status: 'ok', path: 'inventory.yml', devices: DEVICES.length, reloaded_at: NOW })

  if (p === '/containers')
    return send(res, 200, {
      'annet-default': { name: 'annet-default', container_name: 'annet_default_1', description: 'Default annet backend', default: true, status: 'running', error: '' },
      'annet-lab': { name: 'annet-lab', container_name: 'annet_lab_1', description: 'Lab backend', default: false, status: 'running', error: '' },
    })

  if (p === '/routing') return send(res, 200, { 'edge1.example.com': 'annet-lab', 'sw-mikrotik1.example.com': 'annet-lab' })

  // Exec
  if (p === '/execute' && method === 'POST') {
    const b = await readBody(req)
    return send(res, 200, { output: execFor(b.command || ''), status: 0 })
  }

  // Diff / deploy
  if (p === '/diff' && method === 'POST') {
    const b = await readBody(req)
    return send(res, 200, cmdResponse(b.filters || ['core1.example.com'], DIFF_TEXT))
  }
  if (p === '/deploy' && method === 'POST') {
    const b = await readBody(req)
    const dry = b.dry_run
    const out = dry
      ? `[dry-run] would apply 6 line(s) to device\n${DIFF_TEXT}\n[dry-run] no changes committed`
      : `Applied 6 line(s).\nConfiguration committed successfully.`
    return send(res, 200, cmdResponse(b.filters || ['core1.example.com'], out))
  }

  // Operational state (subset)
  if (p === '/state' && method === 'POST') {
    const b = await readBody(req)
    return send(res, 200, {
      host: b.host, vendor: 'huawei', platform: 'ce6870', collected_at: NOW,
      facts: { hostname: b.host, vendor: 'huawei', model: 'CE6870-48S6CQ-EI', serial: '2102113DFN10J1000123', os_version: 'VRP 8.210', uptime: '214d 6h' },
      lldp_neighbors: [
        { local_port: '100GE1/0/1', remote_system: 'core2.example.com', remote_port: '100GE1/0/1', remote_chassis: '', remote_mgmt_ip: '10.0.0.2' },
        { local_port: '100GE1/0/2', remote_system: 'dist1.example.com', remote_port: 'Ethernet49', remote_chassis: '', remote_mgmt_ip: '10.0.1.1' },
      ],
      sections: [{ type: 'facts', cached: false }, { type: 'lldp', cached: false }],
    })
  }

  // Topology
  if (p === '/topology' && method === 'GET') {
    const host = (u.searchParams.get('host') || '').trim()
    const depth = parseInt(u.searchParams.get('depth') || '1', 10)
    return send(res, 200, host ? subgraph(host, isNaN(depth) ? 1 : depth) : fullGraph())
  }
  if (p === '/topology/collect' && method === 'POST') {
    const b = await readBody(req)
    const hosts = b.hosts || []
    const per_host = hosts.map((h) => {
      const known = nodes.has(h) || DEVICES.some((d) => d.hostname === h || (d.aliases || []).includes(h))
      if (!known) return { host: h, reachable: false, error: 'dial tcp: connection refused' }
      const cnt = [...edges.values()].filter((e) => e.local_host === h).length
      return { host: h, reachable: true, edges: cnt || 3 }
    })
    const up = per_host.filter((r) => r.reachable).length
    return send(res, 200, { polled: hosts.length, up, down: hosts.length - up, per_host })
  }

  return send(res, 404, { error: `no mock for ${method} ${p}` })
})

server.listen(PORT, () => console.log(`mock annet-oil on http://localhost:${PORT}`))
