// Types mirroring the annet-oil REST API (base path /api/v0).
// Source: github.com/vadvolo/annet-oil (internal/api/handlers/*, internal/annet/commands.go).

// ---- Health ----------------------------------------------------------------

export interface HealthResponse {
  status: string
  timestamp: string
  version: string
  service: string
}

export interface HealthCheckDetail {
  status: string
  message: string
}

export interface GnetcliStatus {
  enabled: boolean
  running: boolean
  grpc_port: string
  http_port: string
  status: string
  error: string
  service_info: string
}

export interface HealthExtendedResponse extends HealthResponse {
  gnetcli?: GnetcliStatus
  checks?: Record<string, HealthCheckDetail>
}

// ---- Inventory -------------------------------------------------------------

export interface DeviceInfo {
  hostname: string
  ip: string
  port: number
  vendor: string
  platform: string
  description: string
  // Alternative names the device can be targeted by (diff/deploy filters accept
  // either the hostname or one of these). Normalized via deviceAliases().
  aliases?: string[] | string
}

export interface InventoryResponse {
  devices: DeviceInfo[]
  total: number
}

export interface InventoryFilter {
  vendor?: string
  platform?: string
  pattern?: string
}

export interface ReloadResponse {
  status: string
  path: string
  devices: number
  reloaded_at: string
}

// ---- Config commands: gen / diff / patch / deploy --------------------------

export interface CommandRequest {
  filters?: string[]
  generators?: string[]
  exclude_generators?: string[]
  container?: string
  dry_run?: boolean
  parallel?: boolean
  timeout?: number
  quiet?: boolean
  extra_args?: string[]
  environment?: Record<string, string>
}

export interface HostResult {
  container: string
  exit_code: number
  stdout: string
  stderr: string
  error?: string
  duration?: string
}

export interface CommandResponse {
  success: boolean
  results: Record<string, HostResult>
  total_hosts: number
  success_hosts: number
  failed_hosts: number
  error?: string
}

export type ConfigCommand = 'gen' | 'diff' | 'patch' | 'deploy'

// ---- Execute (read-only device commands) -----------------------------------

export interface ExecuteRequest {
  host: string
  command: string
  device?: string
}

export interface ExecuteResponse {
  output: string
  error?: string
  status: number
}

// ---- Check -----------------------------------------------------------------

export interface CheckRequest {
  host: string
  ports?: number[]
  login?: boolean
  timeout?: number
}

export interface PortResult {
  port: number
  open: boolean
  latency_ms: number
  error: string
}

export interface CheckError {
  type: string
  message: string
}

export interface CheckResult {
  hostname: string
  ip: string
  vendor: string
  timestamp: string
  duration_ms: number
  reachable: boolean
  login: string
  login_user?: string
  ports: PortResult[]
  error?: CheckError
}

// ---- Operational state -----------------------------------------------------

export type StateSection = 'facts' | 'interfaces' | 'lldp' | 'mac' | 'arp' | 'routes' | 'all'

export interface StateRequest {
  host: string
  vendor?: string
  states?: StateSection[]
  force?: boolean
}

export interface Facts {
  hostname: string
  vendor: string
  model: string
  serial: string
  os_version: string
  uptime: string
}

export interface Interface {
  name: string
  admin_status: string
  oper_status: string
  description: string
  mac: string
  mtu: number
  speed_mbps: number
  ipv4: string[]
  ipv6: string[]
}

export interface LldpNeighbor {
  local_port: string
  remote_system: string
  remote_port: string
  remote_chassis: string
  remote_mgmt_ip: string
}

export interface MacEntry {
  mac: string
  vlan: number
  interface: string
  type: string
}

export interface ArpEntry {
  ip: string
  mac: string
  interface: string
}

export interface RouteEntry {
  prefix: string
  next_hop: string
  interface: string
  protocol: string
}

export interface StateSectionMeta {
  type: string
  cached: boolean
}

export interface StateError {
  type: string
  message: string
}

export interface DeviceState {
  host: string
  vendor: string
  platform: string
  collected_at: string
  facts?: Facts
  interfaces?: Interface[]
  lldp_neighbors?: LldpNeighbor[]
  mac_table?: MacEntry[]
  arp_table?: ArpEntry[]
  routes?: RouteEntry[]
  sections?: StateSectionMeta[]
  errors?: StateError[]
}

// ---- Featureset ------------------------------------------------------------

export interface FeatureSetRequest {
  vendor?: string
  model: string
  version?: string
  feature?: string
  host?: string
}

export interface FeatureMode {
  name: string
  support: string
  notes: string
}

export interface Feature {
  name: string
  category: string
  title: string
  support: string
  notes: string
  modes?: FeatureMode[]
  refs?: string[]
}

export interface FeatureSet {
  vendor: string
  model: string
  version: string
  family: string
  platform: string
  matched: boolean
  features: Feature[]
  warnings?: string[]
}

// ---- Containers ------------------------------------------------------------

export interface ContainerStatus {
  name: string
  container_name: string
  description: string
  default: boolean
  status: string
  error: string
}

export type ContainersResponse = Record<string, ContainerStatus>

// ---- Routing ---------------------------------------------------------------

export type RoutingTable = Record<string, string>

export interface RoutingEntryRequest {
  hostname: string
  container?: string
}

// ---- Topology --------------------------------------------------------------
// Mirrors annet-oil internal/topology (GET /topology, POST /topology/collect).

export type TopologyStatus = 'up' | 'down' | 'unknown'
export type TopologySource = 'lldp' | 'cdp' | 'ip'

export interface TopologyNode {
  host: string
  status: TopologyStatus
  mgmt_ip?: string
  last_seen: string
}

export interface TopologyEdge {
  local_host: string
  local_port?: string
  remote_host: string
  remote_port?: string
  remote_mgmt_ip?: string
  source: TopologySource
  status: TopologyStatus
  last_seen: string
}

export interface TopologyGraph {
  nodes: TopologyNode[]
  edges: TopologyEdge[]
}

export interface TopologyCollectRequest {
  hosts: string[]
  sources?: TopologySource[]
  vendor?: string
  force?: boolean
}

export interface TopologyCollectHostResult {
  host: string
  reachable: boolean
  edges?: number
  error?: string
}

export interface TopologyCollectResponse {
  polled: number
  up: number
  down: number
  per_host: TopologyCollectHostResult[]
}

// ---- Checkeast / stored diffs (S3 archive) ---------------------------------

/** One archived per-host diff, parsed from its S3 object key. */
export interface StoredDiff {
  key: string
  host: string
  run_id: string
  timestamp: string
  size: number
  last_modified: string
}

/** Response of GET /checkeast/runs. `enabled` is false when archival is off. */
export interface StoredDiffList {
  enabled: boolean
  diffs: StoredDiff[]
}

// ---- Audit trail -----------------------------------------------------------

export interface AuditEventError {
  type: string
  message: string
}

/** One recorded action (mirrors internal/audit.Event). */
export interface AuditEvent {
  id: number
  timestamp: string
  actor: string
  actor_role?: string
  source: string // api | cli | ssh | mcp
  action: string // gen | diff | patch | deploy | execute | check | state | rfc_*
  devices?: string[]
  command?: string
  params?: Record<string, unknown>
  success: boolean
  duration_ms?: number
  error?: AuditEventError
  request_id?: string
}

export interface AuditEventList {
  events: AuditEvent[]
  total: number
}

export interface AuditFilter {
  actor?: string
  device?: string
  action?: string
  source?: string
  from?: string
  to?: string
  success?: boolean
  limit?: number
  offset?: number
}

// ---- Audit dashboard (aggregated stats) ------------------------------------

export interface AuditBucket {
  key: string
  count: number
  success: number
  failure: number
  avg_duration_ms: number
}
export interface AuditTimeBucket {
  bucket: string // RFC3339
  count: number
  success: number
  failure: number
}
export interface AuditSummary {
  total: number
  success: number
  failure: number
  avg_duration_ms: number
  avg_duration_success_ms: number // average over successful commands only
}
export interface AuditStats {
  summary: AuditSummary
  interval: string
  timeline: AuditTimeBucket[]
  by_action: AuditBucket[]
  by_source: AuditBucket[]
  by_status: AuditBucket[]
  by_command: AuditBucket[]
  by_error_type: AuditBucket[]
  by_actor: AuditBucket[]
  by_vendor: AuditBucket[]
}
// Same filters as AuditFilter minus pagination, plus the timeline interval and
// per-cut cap.
export interface AuditStatsFilter {
  actor?: string
  device?: string
  action?: string
  source?: string
  from?: string
  to?: string
  success?: boolean
  interval?: 'hour' | 'day' | 'week' | 'month'
  top?: number
}

// ---- Availability report (device health sweep) -----------------------------

export interface ReportVendorStat {
  vendor: string
  total: number
  reachable: number
  login_ok: number
  commands_ok: number
}

export interface ReportSummary {
  generated_at: string
  duration_ms: number
  total: number
  reachable: number
  unreachable: number
  login_ok: number
  login_failed: number
  login_skipped: number
  commands_ok: number
  commands_failed: number
  commands_skipped: number
  commands_run: boolean
  vendors: ReportVendorStat[]
}

export interface ReportPort {
  port: number
  open: boolean
  latency_ms?: number
  error?: string
}

export interface ReportCommand {
  status: string // ok | failed | skipped
  command?: string
  output_bytes?: number
  duration_ms?: number
  error?: string
}

export interface ReportDevice {
  hostname: string
  ip: string
  vendor?: string
  timestamp: string
  duration_ms: number
  protocol?: string
  reachable: boolean
  login: string // ok | failed | skipped
  login_user?: string
  ports: ReportPort[]
  commands?: ReportCommand
  error?: { type: string; message: string }
}

export interface ReportDeviceList {
  devices: ReportDevice[]
  total: number
}

export interface TrendPoint {
  generated_at: string
  total: number
  reachable: number
  unreachable: number
  login_ok: number
  login_failed: number
  commands_ok: number
  commands_failed: number
}

export interface ReportTrend {
  points: TrendPoint[]
}

export interface ReportDeviceFilter {
  status?: string
  vendor?: string
  q?: string
  limit?: number
  offset?: number
}

// --- netgrab device configuration (GET /config) ---
export interface ConfigVersion {
  timestamp: string // YYYYMMDD-HHMMSS (UTC)
  has_parsed: boolean
  has_raw: boolean
}

export interface ConfigInterface {
  name: string
  description?: string
  enabled: boolean
  type?: string
  mtu?: number
  mac_address?: string
  ip_addresses?: string[]
  mode?: string
  access_vlan?: number
  tagged_vlans?: number[]
  parent?: string
}

export interface ConfigVLAN {
  id: number
  name?: string
}

export interface ConfigRoute {
  prefix: string
  next_hop?: string
  distance?: number
}

export interface ParsedConfig {
  hostname?: string
  vendor?: string
  platform?: string
  model?: string
  os_version?: string
  serial?: string
  management_ip?: string
  source_command?: string
  raw_config_sha256?: string
  raw_config_bytes?: number
  collected_at?: string
  parser?: string
  interfaces?: ConfigInterface[]
  vlans?: ConfigVLAN[]
  routes?: ConfigRoute[]
  warnings?: string[]
}

export interface DeviceConfigResponse {
  hostname: string
  ip?: string
  timestamp?: string
  versions: ConfigVersion[]
  parsed?: ParsedConfig
  raw?: string
}
