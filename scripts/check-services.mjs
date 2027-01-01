import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(resolve(root, '.env'));
} catch {
  // .env opcional: se usan los valores por defecto o del entorno.
}

const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');
const workerUrl = (
  process.env.PYTHON_WORKER_URL ?? 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

async function check(name, url) {
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    const latency = Date.now() - startedAt;
    if (!response.ok) {
      console.log(`[FALLO] ${name}: HTTP ${response.status} (${latency} ms)`);
      return false;
    }
    const payload = await response.json();
    console.log(
      `[OK]    ${name}: ${JSON.stringify(payload.status ?? payload)} (${latency} ms)`,
    );
    return true;
  } catch (error) {
    console.log(
      `[FALLO] ${name}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
}

const apiOk = await check('API NestJS', `${apiUrl}/health`);
const workerOk = await check('Worker FastAPI', `${workerUrl}/health`);

if (apiUrl && apiOk) {
  try {
    const response = await fetch(`${apiUrl}/health`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    const payload = await response.json();
    for (const service of payload.services ?? []) {
      console.log(
        `        ${service.name.padEnd(8)} ${service.status.padEnd(8)} ${service.detail}`,
      );
    }
  } catch {
    // el resumen ya se mostro arriba
  }
}

process.exitCode = apiOk && workerOk ? 0 : 1;
