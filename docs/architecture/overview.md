# Arquitectura

SmartLead AI es un monorepo pnpm con tres aplicaciones y tres paquetes
compartidos. Implementa las fases 1–8: fundación, gestión de negocios,
descubrimiento asíncrono, análisis de presencia digital, IA local con Ollama,
scoring explicable, gestión comercial (contactos, comunicaciones, propuestas y
campañas) y módulos transversales de seguridad, auditoría, supresiones y
configuración.

## Estructura

```text
smartlead-ai/
├── apps/
│   ├── web/          Next.js 16 + React 19 + Tailwind CSS 4 (UI)
│   ├── api/          NestJS 12 + Prisma 7 (API REST principal)
│   └── worker/       FastAPI + Pydantic (servicio Python interno)
├── packages/
│   ├── shared-constants/  Nombres, puertos, estados comerciales, scoring
│   ├── shared-types/      Contratos TypeScript (health, dashboard, paginación)
│   └── shared-config/     Validación de variables de entorno con Zod
├── infrastructure/
│   ├── docker/       Notas de infraestructura local
│   ├── postgres/     Script de inicialización de PostgreSQL
│   └── redis/        Configuración de Redis para desarrollo
├── docs/             Arquitectura, API y guías de desarrollo
├── scripts/          Setup, ejecución del worker y verificación de servicios
├── .env.example
├── docker-compose.yml
├── package.json
└── pnpm-workspace.yaml
```

## Responsabilidades

### `apps/web`

- Presentación, navegación y sistema de diseño.
- Sin lógica de negocio ni acceso directo a base de datos.
- Consume el API mediante `src/services/*` (HTTP) y TanStack Query para estado
  de servidor.
- Estructura: `app/` (rutas), `components/` (UI y layout), `features/`
  (módulos funcionales), `services/`, `hooks/`, `lib/`, `types/`, `styles/`,
  `stores/`.

### `apps/api`

- API REST versionada en `/api/v1` con Swagger en `/docs`.
- Validación global (`ValidationPipe`), CORS restringido a `WEB_URL`, Helmet,
  filtro global de errores con formato `ApiErrorResponse`.
- Módulos independientes en `src/modules/`: `auth`, `users`, `categories`,
  `businesses`, `searches`, `analysis`, `ai`, `suppressions`, `contacts`,
  `communications`, `proposals`, `campaigns`, `dashboard`, `settings`, `audit`
  y `health`.
- `AuthGuard`, `RolesGuard` y `RateLimitGuard` globales; en modo personal el
  guard asigna automáticamente un usuario local `ADMIN` y no exige inicio de
  sesión. Se conserva la base de autenticación (cookie `httpOnly`/bearer
  HMAC-SHA256, roles) para un futuro uso multiusuario.
- `PrismaModule` y `RedisModule` globales con conexiones perezosas: el API
  arranca aunque PostgreSQL o Redis no estén disponibles y lo reporta en
  `/health`.
- Descubrimiento asíncrono con BullMQ cuando Redis está disponible y ejecución
  directa como respaldo; conectores autorizados (`manual`, `openstreetmap`,
  `official-data`) y fallo explícito de conectores no habilitados.
- Esquema Prisma con las 22 entidades del README en `prisma/schema.prisma` y
  migración inicial en `prisma/migrations`.

### `apps/worker`

- Servicio interno FastAPI en el puerto 8000.
- Expone `GET /`, `GET /health`, `POST /analysis/digital-presence` y
  `POST /scoring/score`.
- Inspección web segura contra SSRF (`url_safety.py`): esquema, credenciales,
  IPs privadas/reservadas y DNS en cada salto; límites de redirecciones y
  bytes; análisis heurístico etiquetado como no auditor.
- Scoring determinista y explicable con factores ponderados.
- Directorios `collectors/`, `extractors/`, `analyzers/`, `processors/`,
  `ml/`, `integrations/` disponibles para futuras extensiones.
- Configuración con `pydantic-settings` leyendo el `.env` de la raíz.

### Flujos principales

- **Descubrimiento:** búsqueda guardada → ejecución → conectores →
  normalización/deduplicación → negocios con fuentes trazables.
- **Análisis:** inspección de presencia (worker) → reglas y oportunidades con
  evidencia → scoring explicable (worker) → estado `ANALYZED` y
  `HIGH_POTENTIAL` si supera el umbral.
- **IA local:** Ollama genera diagnóstico comercial y propuestas; si no está
  disponible, las propuestas usan plantilla determinista y el diagnóstico se
  informa como no disponible.
- **Gestión comercial:** contactos, comunicaciones con historial y bloqueo por
  supresiones, propuestas y campañas con negocios asociados.
- **Cumplimiento:** supresiones por contacto/negocio/correo/dominio/teléfono,
  auditoría de acciones y rate limiting.

### Paquetes compartidos

- `@smartlead/shared-constants`: valores sin lógica de presentación.
- `@smartlead/shared-types`: contratos entre API y web (compilados a `dist/`).
- `@smartlead/shared-config`: esquema Zod de variables de entorno usado por el
  API al arrancar.

## Flujo de verificación

```text
Navegador
  └─ web (Next.js)
       ├─ API (TanStack Query, cookie de sesión)
       └─ GET /api/v1/health (cada 15 s)
            └─ api (NestJS)
                 ├─ PostgreSQL  (SELECT 1 vía Prisma + adaptador pg)
                 ├─ Redis       (PING vía ioredis)
                 ├─ Ollama      (GET /api/tags y comprobación del modelo)
                 └─ worker      (GET /health al FastAPI)
```

Cada comprobación tiene un timeout acotado (`HEALTH_CHECK_TIMEOUT_MS`) y
devuelve estado, latencia y detalle sin exponer credenciales ni mensajes
internos.

## Decisiones clave

- **TypeScript estricto** en todo el código Node (`strict`,
  `noUncheckedIndexedAccess`, `noImplicitOverride`).
- **Separación estricta** entre presentación, lógica y acceso a datos.
- **Conexiones perezosas** en el API para que el dashboard pueda diagnosticar
  el entorno aunque falten servicios.
- **Prisma 7 con driver adapter `pg`** en lugar de Prisma 8 (arquitectura nueva
  con contrato propio) para mantener el flujo estándar de migraciones y una
  integración estable con NestJS. Ver ADR 0002.
- **Sin servicios de pago** ni scraping prohibido; Ollama local para IA.
- **Scoring explicable** con pesos configurables y evidencia por factor.

Ver ADRs en `docs/architecture/decisions/`.
