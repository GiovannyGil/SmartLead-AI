'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchSystemHealth } from '@/services/health.service';

export const systemHealthQueryKey = ['system', 'health'] as const;

export function useSystemHealth() {
  return useQuery({
    queryKey: systemHealthQueryKey,
    queryFn: ({ signal }) => fetchSystemHealth(signal),
    retry: 0,
    refetchInterval: 15_000,
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  });
}
