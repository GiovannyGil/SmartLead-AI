import type {
  BusinessCategoryDto,
  BusinessDetail,
  BusinessListQuery,
  BusinessListResponse,
} from '@smartlead/shared-types';
import { apiFetch, buildQuery } from './api';

export interface BusinessListParams extends BusinessListQuery {
  page?: number;
  pageSize?: number;
}

export interface BusinessCreateInput {
  name: string;
  description?: string | null;
  website?: string | null;
  internalNotes?: string | null;
  categoryId?: string | null;
  location?: {
    addressLine?: string | null;
    city?: string | null;
    department?: string | null;
    country?: string;
  } | null;
  source?: {
    sourceType?: 'MANUAL' | 'WEBSITE' | 'DIRECTORIES' | 'SEARCH_ENGINE' | 'OFFICIAL_API' | 'SOCIAL_MEDIA' | 'OTHER';
    provider?: string | null;
    sourceUrl?: string | null;
    notes?: string | null;
  } | null;
  contact?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    notes?: string | null;
  } | null;
}

export interface BusinessUpdateInput {
  name?: string;
  description?: string | null;
  website?: string | null;
  internalNotes?: string | null;
  categoryId?: string | null;
}

export function fetchBusinesses(
  params: BusinessListParams,
  signal?: AbortSignal,
): Promise<BusinessListResponse> {
  return apiFetch<BusinessListResponse>(
    `/businesses${buildQuery({ ...params })}`,
    { signal },
  );
}

export function fetchBusiness(
  id: string,
  signal?: AbortSignal,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${id}`, { signal });
}

export function createBusiness(input: BusinessCreateInput): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>('/businesses', { method: 'POST', body: input });
}

export function updateBusiness(
  id: string,
  input: BusinessUpdateInput,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function updateBusinessStatus(
  id: string,
  status: string,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${id}/status`, {
    method: 'PATCH',
    body: { status },
  });
}

export function deleteBusiness(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/businesses/${id}`, { method: 'DELETE' });
}

export function mergeBusiness(
  id: string,
  targetBusinessId: string,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${id}/merge`, {
    method: 'POST',
    body: { targetBusinessId },
  });
}

export function addBusinessSource(
  businessId: string,
  input: {
    sourceType?: string;
    provider?: string | null;
    sourceUrl?: string | null;
    notes?: string | null;
  },
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${businessId}/sources`, {
    method: 'POST',
    body: input,
  });
}

export function addBusinessLocation(
  businessId: string,
  input: {
    label?: string | null;
    addressLine?: string | null;
    city?: string | null;
    department?: string | null;
    country?: string;
    latitude?: number | null;
    longitude?: number | null;
    isPrimary?: boolean;
  },
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(`/businesses/${businessId}/locations`, {
    method: 'POST',
    body: input,
  });
}

export function removeBusinessLocation(
  businessId: string,
  locationId: string,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(
    `/businesses/${businessId}/locations/${locationId}`,
    { method: 'DELETE' },
  );
}

export function removeBusinessSource(
  businessId: string,
  sourceId: string,
): Promise<BusinessDetail> {
  return apiFetch<BusinessDetail>(
    `/businesses/${businessId}/sources/${sourceId}`,
    { method: 'DELETE' },
  );
}

export function fetchCategories(
  includeInactive = false,
  signal?: AbortSignal,
): Promise<BusinessCategoryDto[]> {
  return apiFetch<BusinessCategoryDto[]>(
    `/categories${includeInactive ? '?includeInactive=true' : ''}`,
    { signal },
  );
}

export function createCategory(input: {
  name: string;
  slug?: string;
  description?: string;
  parentId?: string;
  isActive?: boolean;
}): Promise<BusinessCategoryDto> {
  return apiFetch<BusinessCategoryDto>('/categories', {
    method: 'POST',
    body: input,
  });
}

export function updateCategory(
  id: string,
  input: {
    name?: string;
    slug?: string;
    description?: string | null;
    parentId?: string | null;
    isActive?: boolean;
  },
): Promise<BusinessCategoryDto> {
  return apiFetch<BusinessCategoryDto>(`/categories/${id}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteCategory(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/categories/${id}`, { method: 'DELETE' });
}
