# ADR 0001 — Monorepo pnpm con Next.js, NestJS y FastAPI

- **Estado:** Aceptada
- **Fecha:** 2026-12-31
- **Fase:** 1 (Fundación)

## Contexto

El README define una plataforma local de prospección comercial con tres
responsabilidades técnicas distintas: interfaz web, API/orquestación y
procesamiento en Python. Se requiere trazabilidad, tipado estricto y
reutilización de contratos sin acoplar la presentación a la lógica.

## Decisión

Usar un monorepo con `pnpm workspaces`:

- `apps/web`: Next.js (App Router), React, TypeScript, Tailwind CSS 4,
  componentes estilo shadcn/ui sobre Radix, Lucide, TanStack Query y Zod para
  validar respuestas del API.
- `apps/api`: NestJS modular con Prisma ORM y PostgreSQL, Redis, Swagger.
- `apps/worker`: FastAPI con Pydantic Settings y estructura modular por
  responsabilidad.
- `packages/shared-*`: constantes, tipos y validación de entorno compartidos.

## Consecuencias

- Un solo `pnpm install` gestiona las dependencias Node; los paquetes
  compartidos se compilan a `dist/` antes de usarse.
- El worker Python mantiene su propio entorno virtual (`apps/worker/.venv`) y
  ciclo de dependencias.
- El contrato de salud se comparte vía `@smartlead/shared-types` y se valida
  en tiempo de ejecución con Zod en la web.
- Las fases siguientes agregan módulos dentro de `apps/api/src/modules/`, rutas
  y features en la web, y conectores/analizadores en Python sin cambiar la
  estructura base.
