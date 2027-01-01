# ADR 0002 — Prisma ORM 7 con driver adapter `pg`

- **Estado:** Aceptada
- **Fecha:** 2026-12-31
- **Fase:** 1 (Fundación)

## Contexto

El README exige PostgreSQL con Prisma ORM y migraciones documentadas. Al
iniciar la fundación, `prisma` más reciente en el registro es la versión 8, que
introduce un modelo distinto basado en un "contrato" (`contract.prisma`) y un
cliente propio (`@prisma/orm-postgres`), mientras que `@prisma/client` y
`@prisma/adapter-pg` estables se publican en la línea 7.

NestJS necesita un cliente tipado clásico, inyección de dependencias y un
flujo de migraciones conocido (`prisma migrate dev` / `deploy`).

## Decisión

Fijar Prisma ORM **7.10.1** en API, cliente y adaptador:

- Generador `prisma-client` con salida en `apps/api/src/generated/prisma` y
  `moduleFormat = "cjs"` (compatible con NestJS).
- `PrismaPg` de `@prisma/adapter-pg` como driver adapter.
- `prisma.config.ts` carga el `.env` de la raíz y define esquema y migraciones.
- El cliente generado se ignora en Git y se regenera con `pnpm db:generate`
  (también se ejecuta antes de `build`, `dev`, `typecheck` y `test`).

## Consecuencias

- Flujo estándar de Prisma Migrate y compatibilidad con la integración NestJS.
- Actualizar a Prisma 8 será una decisión separada documentada en un nuevo ADR.
- El esquema incluye las entidades de la sección 6 del README; los campos
  opcionales representan información no verificada.
