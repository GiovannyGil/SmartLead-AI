import { z } from 'zod';
import { DEFAULT_PORTS } from '@smartlead/shared-constants';

function booleanish(defaultValue: boolean) {
  return z.preprocess(
    (value) =>
      value === undefined || value === '' ? String(defaultValue) : value,
    z
      .union([z.boolean(), z.string()])
      .transform((value) =>
        typeof value === 'boolean'
          ? value
          : ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase()),
      ),
  );
}

const optionalUrl = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .pipe(z.url().optional());

/**
 * Esquema de variables de entorno compartido por los servicios Node.
 * Se valida al arrancar el API para fallar rapido ante configuracion invalida.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(DEFAULT_PORTS.api),
  WEB_URL: z.url().default(`http://localhost:${DEFAULT_PORTS.web}`),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL es obligatoria')
    .default(
      `postgresql://smartlead:smartlead@localhost:${DEFAULT_PORTS.postgres}/smartlead_ai?schema=public`,
    ),
  REDIS_URL: z
    .string()
    .min(1, 'REDIS_URL es obligatoria')
    .default(`redis://localhost:${DEFAULT_PORTS.redis}`),
  PYTHON_WORKER_URL: z
    .url()
    .default(`http://127.0.0.1:${DEFAULT_PORTS.worker}`),
  OLLAMA_BASE_URL: z
    .url()
    .default(`http://127.0.0.1:${DEFAULT_PORTS.ollama}`),
  OLLAMA_MODEL: z.string().trim().default(''),
  OLLAMA_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(600000)
    .default(60000),
  HEALTH_CHECK_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(10000)
    .default(1500),
  SWAGGER_ENABLED: booleanish(true),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET debe tener al menos 32 caracteres')
    .default('dev-only-secret-change-me-please-0123456789'),
  SESSION_TTL_HOURS: z.coerce.number().min(1).max(168).default(8),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(10).max(5000).default(300),
  AUTH_RATE_LIMIT_PER_15_MIN: z.coerce
    .number()
    .int()
    .min(3)
    .max(100)
    .default(10),
  DISCOVERY_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
  ENABLE_OSM_CONNECTOR: booleanish(true),
  OSM_NOMINATIM_URL: optionalUrl,
  OSM_OVERPASS_URL: optionalUrl,
  OFFICIAL_DATA_URL: optionalUrl,
  OFFICIAL_DATA_ATTRIBUTION: z.string().trim().max(300).default(''),
});

export type AppEnv = z.infer<typeof envSchema>;

export function formatEnvError(error: z.ZodError): string {
  return error.issues
    .map(
      (issue) =>
        `${issue.path.join('.') || 'env'}: ${issue.message}`,
    )
    .join('; ');
}

export function parseEnv(input: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(input);
  if (!result.success) {
    throw new Error(
      `Configuracion de entorno invalida -> ${formatEnvError(result.error)}`,
    );
  }
  return result.data;
}
