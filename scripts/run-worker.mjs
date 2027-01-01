import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workerDir = join(root, 'apps', 'worker');
const isWindows = process.platform === 'win32';

try {
  process.loadEnvFile?.(join(root, '.env'));
} catch {
  // .env opcional: se usan los valores por defecto o del entorno.
}

const venvPython = isWindows
  ? join(workerDir, '.venv', 'Scripts', 'python.exe')
  : join(workerDir, '.venv', 'bin', 'python');

const python = existsSync(venvPython)
  ? venvPython
  : process.env.PYTHON ?? (isWindows ? 'python' : 'python3');

const host = process.env.WORKER_HOST ?? '127.0.0.1';
const port = process.env.WORKER_PORT ?? '8000';

const result = spawnSync(
  python,
  [
    '-m',
    'uvicorn',
    'app.main:app',
    '--reload',
    '--host',
    host,
    '--port',
    port,
  ],
  {
    cwd: workerDir,
    stdio: 'inherit',
  },
);

if (result.error) {
  console.error(
    `No se pudo iniciar el worker (${result.error.message}). Ejecuta primero: pnpm bootstrap`,
  );
  process.exit(1);
}
process.exit(result.status ?? 1);
