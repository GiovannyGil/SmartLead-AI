import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_VERSION } from '@smartlead/shared-constants';
import type {
  HealthServiceName,
  ServiceHealth,
  ServiceHealthStatus,
  SystemHealthResponse,
} from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';

interface OllamaTagsResponse {
  models?: Array<{ name?: string; model?: string }>;
}

/**
 * Comprueba el estado del API y sus dependencias con timeouts acotados.
 * Ninguna comprobacion debe bloquear la respuesta mas alla del timeout.
 */
@Injectable()
export class HealthService {
  private readonly timeoutMs: number;
  private readonly ollamaBaseUrl: string;
  private readonly ollamaModel: string;
  private readonly workerUrl: string;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {
    this.timeoutMs = config.get<number>('HEALTH_CHECK_TIMEOUT_MS', 1500);
    this.ollamaBaseUrl = config
      .getOrThrow<string>('OLLAMA_BASE_URL')
      .replace(/\/+$/, '');
    this.ollamaModel = config.get<string>('OLLAMA_MODEL', '').trim();
    this.workerUrl = config
      .getOrThrow<string>('PYTHON_WORKER_URL')
      .replace(/\/+$/, '');
  }

  async getHealth(): Promise<SystemHealthResponse> {
    const services = await Promise.all([
      this.measure('database', async () => {
        await this.prisma.$queryRaw`SELECT 1`;
        return 'Conexion activa';
      }),
      this.measure('redis', async () => {
        await this.redis.ping(this.timeoutMs);
        return 'Conexion activa';
      }),
      this.checkOllama(),
      this.measure('worker', async () => {
        const response = await this.fetchWithTimeout(`${this.workerUrl}/health`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return 'Servicio activo';
      }),
    ]);

    const status = services.every((service) => service.status === 'up')
      ? 'ok'
      : 'degraded';

    return {
      status,
      service: 'smartlead-api',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
      services,
    };
  }

  private async checkOllama(): Promise<ServiceHealth> {
    return this.measure('ollama', async () => {
      const response = await this.fetchWithTimeout(
        `${this.ollamaBaseUrl}/api/tags`,
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const payload = (await response.json()) as OllamaTagsResponse;
      const installed = (payload.models ?? [])
        .map((model) => model.name ?? model.model)
        .filter((name): name is string => Boolean(name));

      if (!this.ollamaModel) {
        return `Ollama disponible (${installed.length} modelos instalados)`;
      }

      const installedNormalized = installed.map(normalizeModelName);
      if (!installedNormalized.includes(normalizeModelName(this.ollamaModel))) {
        throw new DegradedCheck(
          `Modelo "${this.ollamaModel}" no instalado (${installed.length} disponibles)`,
        );
      }
      return `Modelo "${this.ollamaModel}" disponible`;
    });
  }

  private async measure(
    name: HealthServiceName,
    probe: () => Promise<string>,
  ): Promise<ServiceHealth> {
    const startedAt = performance.now();
    try {
      const detail = await this.withTimeout(probe(), this.timeoutMs);
      return {
        name,
        status: 'up',
        latencyMs: Math.round(performance.now() - startedAt),
        detail,
      };
    } catch (error) {
      const status: ServiceHealthStatus =
        error instanceof DegradedCheck ? 'degraded' : 'down';
      const detail =
        error instanceof DegradedCheck
          ? error.message
          : error instanceof Error && error.name === 'TimeoutError'
            ? 'Tiempo de espera agotado'
            : error instanceof Error && /^HTTP \d+$/.test(error.message)
              ? `Respondio ${error.message}`
              : 'No disponible';
      return {
        name,
        status,
        latencyMs: Math.round(performance.now() - startedAt),
        detail,
      };
    }
  }

  private async fetchWithTimeout(url: string): Promise<Response> {
    return fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timeout'));
      }, ms);
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error: unknown) => {
          clearTimeout(timer);
          reject(error);
        },
      );
    });
  }
}

class DegradedCheck extends Error {}

function normalizeModelName(name: string): string {
  const trimmed = name.trim().toLowerCase();
  return trimmed.includes(':') ? trimmed : `${trimmed}:latest`;
}
