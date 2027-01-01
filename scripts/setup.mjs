import { copyFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workerDir = join(root, 'apps', 'worker');
const isWindows = process.platform === 'win32';

function quoteArg(arg) {
  return /[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg;
}

function run(label, command, args, cwd = root) {
  console.log(`\n> ${label}`);
  const result = isWindows
    ? spawnSync([command, ...args.map(quoteArg)].join(' '), {
        cwd,
        stdio: 'inherit',
        shell: true,
      })
    : spawnSync(command, args, {
        cwd,
        stdio: 'inherit',
      });
  if (result.status !== 0) {
    console.error(`\nFallo: ${label} (codigo ${result.status ?? 1})`);
    process.exit(result.status ?? 1);
  }
}

function findPython() {
  const candidates = process.env.PYTHON
    ? [process.env.PYTHON]
    : isWindows
      ? ['python', 'py']
      : ['python3', 'python'];

  for (const candidate of candidates) {
    const probe = spawnSync(candidate, ['--version'], {
      stdio: 'ignore',
    });
    if (probe.status === 0) {
      return candidate;
    }
  }
  console.error(
    'No se encontro Python 3.11+ en el PATH. Instalalo o define la variable PYTHON.',
  );
  process.exit(1);
}

const envFile = join(root, '.env');
if (!existsSync(envFile)) {
  copyFileSync(join(root, '.env.example'), envFile);
  console.log('Creado .env a partir de .env.example');
} else {
  console.log('.env ya existe; no se modifico');
}

run('Instalando dependencias Node con pnpm', 'pnpm', ['install']);
run('Compilando paquetes compartidos', 'pnpm', ['build:packages']);

const venvDir = join(workerDir, '.venv');
if (!existsSync(venvDir)) {
  const python = findPython();
  run('Creando entorno virtual de Python', python, ['-m', 'venv', '.venv'], workerDir);
} else {
  console.log('\nEl entorno virtual apps/worker/.venv ya existe');
}

const venvPython = isWindows
  ? join(venvDir, 'Scripts', 'python.exe')
  : join(venvDir, 'bin', 'python');

run(
  'Instalando dependencias Python del worker',
  venvPython,
  ['-m', 'pip', 'install', '-e', '.[dev]'],
  workerDir,
);

console.log('\nSetup completado.');
console.log('Siguientes pasos:');
console.log('  1. Edita .env si necesitas cambiar puertos, credenciales o modelo de Ollama.');
console.log('  2. Inicia PostgreSQL y Redis: docker compose up -d');
console.log('  3. Aplica migraciones: pnpm db:migrate');
console.log('  4. Inicia API y web: pnpm dev');
console.log('  5. Inicia el worker: pnpm dev:worker');
