import { PAGINATION_DEFAULTS } from '@smartlead/shared-constants';
import type { PaginatedResponse } from '@smartlead/shared-types';

export function normalizePagination(
  page?: number,
  pageSize?: number,
): { page: number; pageSize: number; skip: number; take: number } {
  const safePage =
    Number.isFinite(page) && (page ?? 0) >= 1
      ? Math.floor(page as number)
      : PAGINATION_DEFAULTS.page;
  const requestedSize =
    Number.isFinite(pageSize) && (pageSize ?? 0) >= 1
      ? Math.floor(pageSize as number)
      : PAGINATION_DEFAULTS.pageSize;
  const safeSize = Math.min(
    PAGINATION_DEFAULTS.maxPageSize,
    Math.max(1, requestedSize),
  );
  return {
    page: safePage,
    pageSize: safeSize,
    skip: (safePage - 1) * safeSize,
    take: safeSize,
  };
}

export function paginated<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PaginatedResponse<T> {
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

export function parseOptionalBoolean(
  value: string | undefined,
): boolean | undefined {
  if (value === undefined || value === '') {
    return undefined;
  }
  if (value === 'true' || value === '1') {
    return true;
  }
  if (value === 'false' || value === '0') {
    return false;
  }
  return undefined;
}

export function parseOptionalNumber(
  value: string | undefined,
): number | undefined {
  if (value === undefined || value.trim() === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
