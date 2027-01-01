import type {
  ConnectorInfo,
  SearchDto,
  SearchExecutionDto,
  SearchUpsertInput,
} from '@smartlead/shared-types';
import { apiFetch } from './api';

export function fetchSearches(signal?: AbortSignal): Promise<SearchDto[]> {
  return apiFetch<SearchDto[]>('/searches', { signal });
}

export function fetchConnectors(signal?: AbortSignal): Promise<ConnectorInfo[]> {
  return apiFetch<ConnectorInfo[]>('/searches/connectors', { signal });
}

export function fetchSearch(id: string, signal?: AbortSignal): Promise<SearchDto> {
  return apiFetch<SearchDto>(`/searches/${id}`, { signal });
}

export function createSearch(input: SearchUpsertInput): Promise<SearchDto> {
  return apiFetch<SearchDto>('/searches', { method: 'POST', body: input });
}

export function updateSearch(
  id: string,
  input: Partial<SearchUpsertInput>,
): Promise<SearchDto> {
  return apiFetch<SearchDto>(`/searches/${id}`, { method: 'PATCH', body: input });
}

export function deleteSearch(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/searches/${id}`, { method: 'DELETE' });
}

export function executeSearch(id: string): Promise<SearchExecutionDto> {
  return apiFetch<SearchExecutionDto>(`/searches/${id}/execute`, {
    method: 'POST',
  });
}

export function fetchExecution(
  id: string,
  signal?: AbortSignal,
): Promise<SearchExecutionDto> {
  return apiFetch<SearchExecutionDto>(`/searches/executions/${id}`, { signal });
}

export function fetchSearchExecutions(
  id: string,
  signal?: AbortSignal,
): Promise<SearchExecutionDto[]> {
  return apiFetch<SearchExecutionDto[]>(`/searches/${id}/executions`, { signal });
}

export function cancelExecution(id: string): Promise<SearchExecutionDto> {
  return apiFetch<SearchExecutionDto>(`/searches/executions/${id}/cancel`, {
    method: 'POST',
  });
}
