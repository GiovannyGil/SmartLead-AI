import { z } from 'zod';
import type { SystemHealthResponse } from '@smartlead/shared-types';
import { API_BASE_URL } from '@/lib/env';

const serviceHealthSchema = z.object({
  name: z.enum(['database', 'redis', 'ollama', 'worker']),
  status: z.enum(['up', 'down', 'degraded', 'not_configured']),
  latencyMs: z.number().nullable(),
  detail: z.string(),
});

const systemHealthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
  services: z.array(serviceHealthSchema),
});

export class ApiRequestError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

/** Consulta el estado del API y valida la respuesta contra el contrato. */
export async function fetchSystemHealth(
  signal?: AbortSignal,
): Promise<SystemHealthResponse> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/health`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiRequestError(
      `No se pudo conectar con el API en ${API_BASE_URL}. Verifica que el servicio esté activo.`,
    );
  }

  if (!response.ok) {
    throw new ApiRequestError(
      `El API respondió con estado ${response.status}.`,
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiRequestError('El API devolvió una respuesta que no es JSON.');
  }

  const parsed = systemHealthSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiRequestError(
      'La respuesta de salud del API no cumple el contrato esperado.',
    );
  }

  return parsed.data;
}
