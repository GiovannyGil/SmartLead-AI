/**
 * URL publica del API NestJS. Se puede sobreescribir en `apps/web/.env.local`
 * con NEXT_PUBLIC_API_URL; el valor por defecto coincide con el entorno local.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');
