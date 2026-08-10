// Typed wrappers around each annet-oil endpoint.
import { apiRequest } from './api'
import type {
  CheckRequest,
  CheckResult,
  CommandRequest,
  CommandResponse,
  ConfigCommand,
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
  RoutingEntryRequest,
  RoutingTable,
  StateRequest,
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
