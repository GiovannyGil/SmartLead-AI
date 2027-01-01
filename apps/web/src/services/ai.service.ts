import type {
  AIAnalysisDto,
  AIAnalysisResponse,
  AIAnalysisType,
  AIStatusResponse,
  ModelConfigurationDto,
  ModelConfigurationInput,
} from '@smartlead/shared-types';
import { apiFetch } from './api';

export function fetchAiStatus(signal?: AbortSignal): Promise<AIStatusResponse> {
  return apiFetch<AIStatusResponse>('/ai/status', { signal });
}

export function fetchModelConfigs(signal?: AbortSignal): Promise<ModelConfigurationDto[]> {
  return apiFetch<ModelConfigurationDto[]>('/ai/models', { signal });
}

export function createModelConfig(
  input: ModelConfigurationInput,
): Promise<ModelConfigurationDto> {
  return apiFetch<ModelConfigurationDto>('/ai/models', {
    method: 'POST',
    body: input,
  });
}

export function updateModelConfig(
  id: string,
  input: Partial<ModelConfigurationInput>,
): Promise<ModelConfigurationDto> {
  return apiFetch<ModelConfigurationDto>(`/ai/models/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteModelConfig(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/ai/models/${id}`, { method: 'DELETE' });
}

export function analyzeBusinessWithAi(
  businessId: string,
  type: AIAnalysisType = 'BUSINESS_DIAGNOSIS',
): Promise<AIAnalysisResponse> {
  return apiFetch<AIAnalysisResponse>(`/businesses/${businessId}/ai-analyze`, {
    method: 'POST',
    body: { type },
  });
}

export function fetchBusinessAiAnalyses(
  businessId: string,
  signal?: AbortSignal,
): Promise<AIAnalysisDto[]> {
  return apiFetch<AIAnalysisDto[]>(`/businesses/${businessId}/ai-analyses`, {
    signal,
  });
}
