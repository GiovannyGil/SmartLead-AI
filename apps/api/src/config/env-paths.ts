import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Sube por el arbol de directorios hasta encontrar la raiz del monorepo. */
export function findRepoRoot(start: string = process.cwd()): string {
  let current = resolve(start);

  while (true) {
    if (existsSync(join(current, 'pnpm-workspace.yaml'))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      return resolve(start);
    }
    current = parent;
  }
}

/** El API lee el .env de la raiz; tambien admite un .env local en apps/api. */
export function envFilePaths(): string[] {
  const root = findRepoRoot();
  const paths = [join(root, '.env')];
  const local = resolve(process.cwd(), '.env');

  if (local !== paths[0]) {
    paths.push(local);
  }
  return paths;
}
