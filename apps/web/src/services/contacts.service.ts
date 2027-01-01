import type {
  ContactDto,
  ContactInput,
  ContactListQuery,
  CommunicationChannel,
  CommunicationDirection,
  CommunicationDto,
  CommunicationInput,
  PaginatedResponse,
  SuppressionDto,
  SuppressionInput,
} from '@smartlead/shared-types';
import { apiFetch, buildQuery } from './api';

export interface ContactListParams extends ContactListQuery {
  suppressed?: 'true' | 'false' | '';
  page?: number;
  pageSize?: number;
}

export function fetchContacts(
  params: ContactListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ContactDto>> {
  return apiFetch<PaginatedResponse<ContactDto>>(
    `/contacts${buildQuery({ ...params })}`,
    { signal },
  );
}

export function fetchBusinessContacts(
  businessId: string,
  signal?: AbortSignal,
): Promise<ContactDto[]> {
  return apiFetch<ContactDto[]>(`/businesses/${businessId}/contacts`, { signal });
}

export function createContact(input: ContactInput): Promise<ContactDto> {
  return apiFetch<ContactDto>('/contacts', { method: 'POST', body: input });
}

export function updateContact(
  id: string,
  input: Partial<ContactInput>,
): Promise<ContactDto> {
  return apiFetch<ContactDto>(`/contacts/${id}`, { method: 'PATCH', body: input });
}

export function deleteContact(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/contacts/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Comunicaciones
// ---------------------------------------------------------------------------

export function fetchCommunications(
  params: {
    q?: string;
    businessId?: string;
    contactId?: string;
    channel?: CommunicationChannel | '';
    direction?: CommunicationDirection | '';
    page?: number;
    pageSize?: number;
  },
  signal?: AbortSignal,
): Promise<PaginatedResponse<CommunicationDto>> {
  return apiFetch<PaginatedResponse<CommunicationDto>>(
    `/communications${buildQuery({ ...params })}`,
    { signal },
  );
}

export function createCommunication(
  input: CommunicationInput,
): Promise<CommunicationDto> {
  return apiFetch<CommunicationDto>('/communications', {
    method: 'POST',
    body: input,
  });
}

export function updateCommunication(
  id: string,
  input: Partial<CommunicationInput>,
): Promise<CommunicationDto> {
  return apiFetch<CommunicationDto>(`/communications/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteCommunication(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/communications/${id}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Exclusiones
// ---------------------------------------------------------------------------

export function fetchSuppressions(
  params: { type?: string; includeReleased?: boolean },
  signal?: AbortSignal,
): Promise<SuppressionDto[]> {
  return apiFetch<SuppressionDto[]>(
    `/suppressions${buildQuery({
      type: params.type,
      includeReleased: params.includeReleased ? 'true' : undefined,
    })}`,
    { signal },
  );
}

export function createSuppression(
  input: SuppressionInput,
): Promise<SuppressionDto> {
  return apiFetch<SuppressionDto>('/suppressions', { method: 'POST', body: input });
}

export function releaseSuppression(id: string): Promise<SuppressionDto> {
  return apiFetch<SuppressionDto>(`/suppressions/${id}/release`, {
    method: 'POST',
  });
}

export function checkSuppression(input: {
  email?: string;
  phone?: string;
  domain?: string;
  businessId?: string;
  contactId?: string;
}): Promise<SuppressionDto | null> {
  return apiFetch<SuppressionDto | null>('/suppressions/check', {
    method: 'POST',
    body: input,
  });
}
