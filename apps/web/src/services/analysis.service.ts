import type {
  BusinessAnalysisDto,
  DigitalPresenceDto,
  LeadScoreDto,
  MlReadinessResponse,
  OpportunityDto,
} from '@smartlead/shared-types';
import { apiFetch } from './api';

export interface AnalysisOverviewResponse {
  recentAnalyses: Array<BusinessAnalysisDto & { business?: { id: string; name: string } }>;
  recentOpportunities: Array<
    OpportunityDto & { business?: { id: string; name: string } }
  >;
  counts: {
    totalAnalyses: number;
    completedAnalyses: number;
    activeOpportunities: number;
    highConfidenceOpportunities: number;
  };
}

export function fetchAnalysisOverview(
  signal?: AbortSignal,
): Promise<AnalysisOverviewResponse> {
  return apiFetch<AnalysisOverviewResponse>('/analysis/overview', { signal });
}

export function fetchMlReadiness(signal?: AbortSignal): Promise<MlReadinessResponse> {
  return apiFetch<MlReadinessResponse>('/scoring/ml-readiness', { signal });
}

export function inspectPresence(businessId: string): Promise<DigitalPresenceDto> {
  return apiFetch<DigitalPresenceDto>(`/businesses/${businessId}/presence/inspect`, {
    method: 'POST',
  });
}

export function analyzeBusiness(
  businessId: string,
  type: 'GENERAL' | 'COMMERCIAL_DIAGNOSIS' | 'OPPORTUNITY' | 'DIGITAL_PRESENCE' = 'GENERAL',
): Promise<BusinessAnalysisDto> {
  return apiFetch<BusinessAnalysisDto>(`/businesses/${businessId}/analyze`, {
    method: 'POST',
    body: { type },
  });
}

export function scoreBusiness(businessId: string): Promise<LeadScoreDto> {
  return apiFetch<LeadScoreDto>(`/businesses/${businessId}/score`, {
    method: 'POST',
  });
}
