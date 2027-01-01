import type {
  AppSettingsResponse,
  AuditLogEntry,
  DashboardOverview,
  PaginatedResponse,
  ScoringWeights,
  ScoringWeightsInput,
} from '@smartlead/shared-types';
import { apiFetch, buildQuery } from './api';

export function fetchDashboardOverview(
  signal?: AbortSignal,
): Promise<DashboardOverview> {
  return apiFetch<DashboardOverview>('/dashboard/overview', { signal });
}

export function fetchSettings(signal?: AbortSignal): Promise<AppSettingsResponse> {
  return apiFetch<AppSettingsResponse>('/settings', { signal });
}

export function updateScoringSettings(
  input: ScoringWeightsInput,
): Promise<ScoringWeights> {
  return apiFetch<ScoringWeights>('/settings/scoring', {
    method: 'PATCH',
    body: input,
  });
}

export function updateProviderSettings(
  providers: Record<string, boolean>,
): Promise<{ providers: Record<string, boolean> }> {
  return apiFetch<{ providers: Record<string, boolean> }>('/settings/providers', {
    method: 'PATCH',
    body: { providers },
  });
}

export function fetchAuditLogs(
  params: {
    page?: number;
    pageSize?: number;
    action?: string;
    entityType?: string;
  },
  signal?: AbortSignal,
): Promise<PaginatedResponse<AuditLogEntry>> {
  return apiFetch<PaginatedResponse<AuditLogEntry>>(
    `/audit${buildQuery({ ...params })}`,
    { signal },
  );
}
