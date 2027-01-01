import type {
  PaginatedResponse,
  ProposalGenerateInput,
  ProposalListQuery,
  ProposalStatus,
  ProposalSummary,
} from '@smartlead/shared-types';
import { apiFetch, buildQuery } from './api';

export interface ProposalListParams extends ProposalListQuery {
  page?: number;
  pageSize?: number;
}

export function fetchProposals(
  params: ProposalListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ProposalSummary>> {
  return apiFetch<PaginatedResponse<ProposalSummary>>(
    `/proposals${buildQuery({ ...params })}`,
    { signal },
  );
}

export function fetchProposal(
  id: string,
  signal?: AbortSignal,
): Promise<ProposalSummary> {
  return apiFetch<ProposalSummary>(`/proposals/${id}`, { signal });
}

export function fetchBusinessProposals(
  businessId: string,
  signal?: AbortSignal,
): Promise<ProposalSummary[]> {
  return apiFetch<ProposalSummary[]>(`/businesses/${businessId}/proposals`, {
    signal,
  });
}

export function createProposal(input: {
  businessId: string;
  contactId?: string | null;
  title: string;
  content: string;
  status?: ProposalStatus;
}): Promise<ProposalSummary> {
  return apiFetch<ProposalSummary>('/proposals', { method: 'POST', body: input });
}

export function generateProposal(
  input: ProposalGenerateInput,
): Promise<ProposalSummary> {
  return apiFetch<ProposalSummary>('/proposals/generate', {
    method: 'POST',
    body: input,
  });
}

export function updateProposal(
  id: string,
  input: {
    contactId?: string | null;
    title?: string;
    content?: string;
    status?: ProposalStatus;
  },
): Promise<ProposalSummary> {
  return apiFetch<ProposalSummary>(`/proposals/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteProposal(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/proposals/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Campañas
// ---------------------------------------------------------------------------

import type { CampaignDetail, CampaignDto, CampaignInput } from '@smartlead/shared-types';

export function fetchCampaigns(signal?: AbortSignal): Promise<CampaignDto[]> {
  return apiFetch<CampaignDto[]>('/campaigns', { signal });
}

export function fetchCampaign(
  id: string,
  signal?: AbortSignal,
): Promise<CampaignDetail> {
  return apiFetch<CampaignDetail>(`/campaigns/${id}`, { signal });
}

export function createCampaign(input: CampaignInput): Promise<CampaignDetail> {
  return apiFetch<CampaignDetail>('/campaigns', { method: 'POST', body: input });
}

export function updateCampaign(
  id: string,
  input: Partial<CampaignInput>,
): Promise<CampaignDetail> {
  return apiFetch<CampaignDetail>(`/campaigns/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteCampaign(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/campaigns/${id}`, { method: 'DELETE' });
}

export function addCampaignBusinesses(
  id: string,
  input: {
    businessIds?: string[];
    applyFilter?: boolean;
    filter?: Record<string, unknown>;
  },
): Promise<CampaignDetail> {
  return apiFetch<CampaignDetail>(`/campaigns/${id}/businesses`, {
    method: 'POST',
    body: input,
  });
}

export function removeCampaignBusiness(
  id: string,
  businessId: string,
): Promise<CampaignDetail> {
  return apiFetch<CampaignDetail>(`/campaigns/${id}/businesses/${businessId}`, {
    method: 'DELETE',
  });
}
