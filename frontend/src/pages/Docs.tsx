import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader, Card, Badge } from '@/components/ui/primitives'

/**
 * In-app English documentation. A self-contained user guide covering the main
 * operational workflows: exec commands, diff, diff & deploy, and topology.
 * Kept dependency-free (no markdown renderer) so it ships with the SPA.
 */
export function Docs() {
  return (
    <div>
      <PageHeader
        title="Documentation"
        description="A short guide to the annet-oil web console — how to run read-only commands, review configuration diffs, deploy safely, and explore the network topology."
      />

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block">
          <div className="sticky top-20 space-y-1 text-sm">
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-500">On this page</p>
            {TOC.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                className="block rounded-md px-3 py-1.5 text-slate-400 transition-colors hover:bg-ink-800 hover:text-slate-200"
              >
                {t.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="min-w-0 space-y-4">
          <Section id="overview" title="Overview">
            <P>
              The console talks to the <Code>annet-oil</Code> REST API (base path <Code>/api/v0</Code>,
              Bearer token). Every action here maps directly to an annet-oil endpoint, so the UI is a
              thin, auditable layer over the same operations you could script.
            </P>
            <P>
              Three workflows cover day-to-day operations:
            </P>
            <Ul>
              <li>
                <B>Exec commands</B> — run <em>read-only</em> show/display commands on a single device.
              </li>
              <li>
                <B>Diff</B> — compute the difference between the generated (intended) config and what is
                running, without changing anything.
              </li>
              <li>
                <B>Diff &amp; Deploy</B> — review a diff, then push it (with a dry-run and an explicit
                confirmation step).
              </li>
              <li>
                <B>Topology</B> — discover and browse device neighbors (LLDP / CDP / IP) as a graph.
              </li>
            </Ul>
          </Section>

          <Section id="auth" title="Signing in">
            <P>
              On the login screen enter the API base URL (or leave it empty to use the same-origin nginx
              proxy) and a Bearer token. The credentials are validated against <Code>/health</Code> and
              stored in <Code>localStorage</Code>. The top bar shows the live API status.
            </P>
          </Section>

          <Section id="exec" title="Exec commands">
            <P>
              Open a device from <Link className="link" to="/inventory">Inventory</Link>, then the{' '}
              <B>Exec Commands</B> tab. Type a command and press <B>Run</B>. annet-oil only permits{' '}
              <em>read-only</em> commands — <Code>show</Code>, <Code>display</Code>, <Code>ping</Code>,{' '}
              <Code>traceroute</Code>, and MikroTik <Code>print</Code>/<Code>export</Code>/<Code>monitor</Code>.
              Anything that could change configuration is rejected with a <Badge tone="error">403</Badge>.
            </P>
            <P>The input is vendor-aware: suggestions and quick chips adapt to the device family.</P>
            <Endpoint method="POST" path="/execute" />
            <Pre>{`{
  "host": "core1.example.com",
  "command": "show ip interface brief"
}`}</Pre>
            <P>The response carries the raw device output and an exit status:</P>
            <Pre>{`{
  "output": "Interface  IP-Address    OK? Status\\nEth1/1     10.0.0.1      YES up ...",
  "status": 0
}`}</Pre>
            <Callout tone="info">
              Because exec is read-only it is safe to run against production at any time — it never
              mutates device state.
            </Callout>
          </Section>

          <Section id="diff" title="Diff">
            <P>
              A diff answers “what <em>would</em> change if I deployed the intended configuration right
              now?” It generates config from the annet generators and compares it against the running
              config. Nothing is written to the device.
            </P>
            <P>
              Use it from a device’s <B>Diff → Deploy</B> tab (single host) or the{' '}
              <Link className="link" to="/diff">Diff &amp; Deploy</Link> page (many hosts). Optionally
              narrow the scope with generators:
            </P>
            <Ul>
              <li>
                <B>Generators (-g)</B> — run only these generators (e.g. <Code>interfaces bgp</Code>).
              </li>
              <li>
                <B>Exclude generators (-G)</B> — skip these (e.g. <Code>acl</Code>).
              </li>
            </Ul>
            <Endpoint method="POST" path="/diff" />
            <Pre>{`{
  "filters": ["core1.example.com"],
  "generators": ["interfaces", "bgp"]
}`}</Pre>
            <P>
              The result is grouped per host; an empty diff means the device already matches the intended
              config.
            </P>
          </Section>

          <Section id="deploy" title="Diff &amp; Deploy">
            <P>
              Deploy pushes the generated configuration to devices. The console always makes you{' '}
              <B>calculate a diff first</B>, then deploy is enabled. On confirm you choose:
            </P>
            <Ul>
              <li>
                <B>Dry run</B> (default) — annet computes and validates the change but does not commit it.
                Safe rehearsal.
              </li>
              <li>
                <B>Deploy for real</B> — pushes configuration to live devices. Clearly flagged in red.
              </li>
            </Ul>
            <Endpoint method="POST" path="/deploy" />
            <Pre>{`{
  "filters": ["core1.example.com"],
  "generators": ["interfaces"],
  "dry_run": true
}`}</Pre>
            <Callout tone="warn">
              A real deploy changes live devices. Review the diff, prefer a dry-run first, and scope with
              generators when you only intend to touch part of the config.
            </Callout>
            <P className="text-slate-400">
              Recommended flow: <B>select targets → Calculate diff → review → Deploy → Dry run → Deploy
              for real</B>.
            </P>
          </Section>

          <Section id="topology" title="Topology &amp; neighbors">
            <P>
              The <Link className="link" to="/topology">Topology</Link> page builds a network graph from
              per-device neighbor data. <B>Collect</B> polls the hosts you list and records their links
              from the chosen sources:
            </P>
            <Ul>
              <li><B>LLDP</B> — Link Layer Discovery Protocol neighbors.</li>
              <li><B>CDP</B> — Cisco Discovery Protocol neighbors.</li>
              <li><B>IP / ARP</B> — directly-connected hosts learned from the ARP table.</li>
            </Ul>
            <Endpoint method="POST" path="/topology/collect" />
            <Pre>{`{
  "hosts": ["core1.example.com", "core2.example.com"],
  "sources": ["lldp", "ip"]
}`}</Pre>
            <P>
              Collecting never deletes data: an unreachable device (and its links) is marked{' '}
              <Badge tone="error">down</Badge> rather than removed, so the last-known topology is
              preserved. A neighbor that has been seen but not polled directly shows as{' '}
              <Badge tone="neutral">unknown</Badge>.
            </P>
            <P>Read the stored graph, or a subgraph around one host:</P>
            <Endpoint method="GET" path="/topology?host=core1.example.com&depth=1" />
            <P>
              Select any node — in the graph, the node table, or via a device’s <B>Neighbors</B> tab — to
              inspect its links: local port, remote port, source and status. Use <B>Focus</B> and the{' '}
              <B>Depth</B> slider to zoom into one device’s N-hop neighborhood.
            </P>
          </Section>

          <Section id="tips" title="Tips">
            <Ul>
              <li>Target many devices at once by filtering Inventory, then “Add” the matches.</li>
              <li>Aliases work as targets too — diff/deploy accept a hostname or any of its aliases.</li>
              <li>Use <B>Force</B> on Operational State / Topology to bypass the state cache.</li>
              <li>The <B>Container</B> selector pins a specific annet backend when routing is ambiguous.</li>
            </Ul>
          </Section>
        </div>
      </div>
    </div>
  )
}

const TOC = [
  { id: 'overview', label: 'Overview' },
  { id: 'auth', label: 'Signing in' },
  { id: 'exec', label: 'Exec commands' },
  { id: 'diff', label: 'Diff' },
  { id: 'deploy', label: 'Diff & Deploy' },
  { id: 'topology', label: 'Topology & neighbors' },
  { id: 'tips', label: 'Tips' },
]

// ---- Small presentational helpers (local to the docs page) -----------------

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card className="scroll-mt-20 p-6" >
      <h2 id={id} className="mb-3 scroll-mt-20 text-lg font-semibold text-slate-100">
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">{children}</div>
    </Card>
  )
}

function P({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={className}>{children}</p>
}

function B({ children }: { children: ReactNode }) {
  return <span className="font-semibold text-slate-100">{children}</span>
}

function Ul({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-slate-600">{children}</ul>
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-ink-850 px-1.5 py-0.5 font-mono text-xs text-cyan-300">{children}</code>
}

function Pre({ children }: { children: ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-ink-700 bg-ink-950/60 p-3 font-mono text-xs leading-relaxed text-slate-200">
      {children}
    </pre>
  )
}

function Endpoint({ method, path }: { method: string; path: string }) {
  const tone = method === 'GET' ? 'info' : method === 'POST' ? 'ok' : 'neutral'
  return (
    <div className="flex items-center gap-2">
      <Badge tone={tone as 'info' | 'ok' | 'neutral'}>{method}</Badge>
      <code className="font-mono text-xs text-slate-300">/api/v0{path}</code>
    </div>
  )
}

function Callout({ tone, children }: { tone: 'info' | 'warn'; children: ReactNode }) {
  const cls =
    tone === 'warn'
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
      : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'
  return <div className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>
}
