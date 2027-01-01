import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../database/prisma.service';
import type { RedisService } from '../../database/redis.service';
import { HealthService } from './health.service';

const originalFetch = globalThis.fetch;

function createConfig(): ConfigService {
  const values: Record<string, string | number> = {
    HEALTH_CHECK_TIMEOUT_MS: 500,
    OLLAMA_BASE_URL: 'http://ollama.test',
    OLLAMA_MODEL: 'llama3.1:8b',
    PYTHON_WORKER_URL: 'http://worker.test',
  };
  return {
    get: (key: string, fallback?: unknown) => values[key] ?? fallback,
    getOrThrow: (key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing ${key}`);
      }
      return value;
    },
  } as unknown as ConfigService;
}

function createService(options: { prismaFails?: boolean } = {}) {
  const prisma = {
    $queryRaw: options.prismaFails
      ? async () => {
          throw new Error('ECONNREFUSED');
        }
      : async () => [{ '?column?': 1 }],
  } as unknown as PrismaService;
  const redis = {
    ping: async () => 'PONG',
  } as unknown as RedisService;
  return new HealthService(createConfig(), prisma, redis);
}

function mockFetch(options: {
  models?: string[];
  ollamaStatus?: number;
  workerStatus?: number;
}) {
  const {
    models = ['llama3.1:8b'],
    ollamaStatus = 200,
    workerStatus = 200,
  } = options;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/api/tags')) {
      return new Response(
        JSON.stringify({ models: models.map((name) => ({ name })) }),
        {
          status: ollamaStatus,
          headers: { 'content-type': 'application/json' },
        },
      );
    }
    if (url.endsWith('/health')) {
      return new Response(JSON.stringify({ status: 'ok' }), {
        status: workerStatus,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw new Error(`URL no esperada: ${url}`);
  }) as typeof fetch;
}

describe('HealthService', () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('reporta ok cuando todas las dependencias responden', async () => {
    mockFetch({});
    const health = await createService().getHealth();

    assert.equal(health.status, 'ok');
    assert.equal(health.service, 'smartlead-api');
    assert.deepEqual(
      health.services.map((service) => service.name),
      ['database', 'redis', 'ollama', 'worker'],
    );
    assert.ok(health.services.every((service) => service.status === 'up'));
    assert.match(
      health.services.find((service) => service.name === 'ollama')?.detail ?? '',
      /llama3\.1:8b/,
    );
  });

  it('marca degraded cuando el worker responde con error', async () => {
    mockFetch({ workerStatus: 503 });
    const health = await createService().getHealth();

    assert.equal(health.status, 'degraded');
    const worker = health.services.find((service) => service.name === 'worker');
    assert.equal(worker?.status, 'down');
    assert.equal(worker?.detail, 'Respondio HTTP 503');
  });

  it('marca degraded si el modelo configurado de Ollama no esta instalado', async () => {
    mockFetch({ models: ['qwen2.5:7b'] });
    const health = await createService().getHealth();

    assert.equal(health.status, 'degraded');
    const ollama = health.services.find((service) => service.name === 'ollama');
    assert.equal(ollama?.status, 'degraded');
    assert.match(ollama?.detail ?? '', /no instalado/);
  });

  it('no expone detalles internos cuando la base de datos falla', async () => {
    mockFetch({});
    const health = await createService({ prismaFails: true }).getHealth();

    assert.equal(health.status, 'degraded');
    const database = health.services.find(
      (service) => service.name === 'database',
    );
    assert.equal(database?.status, 'down');
    assert.equal(database?.detail, 'No disponible');
  });
});
