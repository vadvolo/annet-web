// Typed wrappers around each annet-oil endpoint.
import { apiRequest } from './api'
import type {
  CheckRequest,
  CheckResult,
  CommandRequest,
  CommandResponse,
  ConfigCommand,
  DeviceConfigResponse,
  ContainersResponse,
  DeviceState,
  ExecuteRequest,
  ExecuteResponse,
  FeatureSet,
  FeatureSetRequest,
  HealthExtendedResponse,
  InventoryFilter,
  InventoryResponse,
  ReloadResponse,
  AuditEventList,
  AuditFilter,
  AuditStats,
  AuditStatsFilter,
  ReportSummary,
  ReportDeviceList,
  ReportDeviceFilter,
  ReportTrend,
  RoutingEntryRequest,
  RoutingTable,
  StateRequest,
  StoredDiffList,
  TopologyCollectRequest,
  TopologyCollectResponse,
  TopologyGraph,
} from './types'

export const health = {
  extended: (signal?: AbortSignal) =>
    apiRequest<HealthExtendedResponse>('/health/extended', { signal }),
}

export const inventory = {
  list: (filter: InventoryFilter = {}, signal?: AbortSignal) =>
    apiRequest<InventoryResponse>('/inventory', { query: { ...filter }, signal }),
  reload: () => apiRequest<ReloadResponse>('/inventory/reload', { method: 'POST' }),
}

export const containers = {
  list: (signal?: AbortSignal) => apiRequest<ContainersResponse>('/containers', { signal }),
}

// gen / diff / patch / deploy share one request/response contract.
export function runConfigCommand(
  command: ConfigCommand,
  req: CommandRequest,
): Promise<CommandResponse> {
  return apiRequest<CommandResponse>(`/${command}`, { method: 'POST', body: req })
}

export const state = {
  get: (req: StateRequest, signal?: AbortSignal) =>
    apiRequest<DeviceState>('/state', { method: 'POST', body: req, signal }),
}

export const check = {
  run: (req: CheckRequest, signal?: AbortSignal) =>
    apiRequest<CheckResult>('/check', { method: 'POST', body: req, signal }),
}

// Device configuration collected by the netgrab pipeline (read-only).
export const deviceConfig = {
  get: (host: string, version?: string, signal?: AbortSignal) =>
    apiRequest<DeviceConfigResponse>('/config', { query: { host, version }, signal }),
}

export const execute = {
  run: (req: ExecuteRequest, signal?: AbortSignal) =>
    apiRequest<ExecuteResponse>('/execute', { method: 'POST', body: req, signal }),
}

export const featureset = {
  get: (req: FeatureSetRequest, signal?: AbortSignal) =>
    apiRequest<FeatureSet>('/featureset', { query: { ...req }, signal }),
}

export const routing = {
  list: (signal?: AbortSignal) => apiRequest<RoutingTable>('/routing', { signal }),
  add: (req: RoutingEntryRequest) => apiRequest<{ message: string }>('/routing', { method: 'POST', body: req }),
  remove: (hostname: string) =>
    apiRequest<{ message: string }>('/routing', { method: 'DELETE', body: { hostname } }),
}

// Device-availability report (health sweep result.json + trend).
export const report = {
  summary: (signal?: AbortSignal) => apiRequest<ReportSummary>('/report', { signal }),
  devices: (f: ReportDeviceFilter = {}, signal?: AbortSignal) =>
    apiRequest<ReportDeviceList>('/report/devices', { query: { ...f }, signal }),
  trend: (days = 7, signal?: AbortSignal) =>
    apiRequest<ReportTrend>('/report/trend', { query: { days }, signal }),
  raw: (host: string, signal?: AbortSignal) =>
    apiRequest<string>('/report/raw', { query: { host }, signal }),
}

// Audit trail (who ran which command). Requires audit.enabled + PostgreSQL.
export const audit = {
  list: (filter: AuditFilter = {}, signal?: AbortSignal) =>
    apiRequest<AuditEventList>('/audit', { query: { ...filter }, signal }),
  // Aggregated statistics for the audit dashboard.
  stats: (filter: AuditStatsFilter = {}, signal?: AbortSignal) =>
    apiRequest<AuditStats>('/audit/stats', { query: { ...filter }, signal }),
}

// Stored diffs archived to S3 by the /checkeast endpoint.
export const checkeast = {
  // Archived per-host diffs, newest first; optionally filtered to one device.
  runs: (host?: string, signal?: AbortSignal) =>
    apiRequest<StoredDiffList>('/checkeast/runs', { query: { host }, signal }),
  // Raw diff text (or decoded combined JSON) for one archived object key.
  object: (key: string, signal?: AbortSignal) =>
    apiRequest<string>('/checkeast/object', { query: { key }, signal }),
}

export const topology = {
  // Whole graph, or the subgraph within `depth` hops of `host`.
  graph: (params: { host?: string; depth?: number } = {}, signal?: AbortSignal) =>
    apiRequest<TopologyGraph>('/topology', {
      query: { host: params.host, depth: params.depth },
      signal,
    }),
  collect: (req: TopologyCollectRequest) =>
    apiRequest<TopologyCollectResponse>('/topology/collect', { method: 'POST', body: req }),
}
