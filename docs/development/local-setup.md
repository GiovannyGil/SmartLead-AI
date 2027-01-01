# Guía de instalación y ejecución local

Esta guía deja SmartLead AI funcionando en local con todas las fases
implementadas (fundación, gestión de negocios, descubrimiento, análisis, IA
local, scoring y gestión comercial).

## 1. Requisitos previos

| Herramienta | Versión recomendada | Notas |
| --- | --- | --- |
| Node.js | >= 20 (probado con 26.4) | Incluye npm/npx |
| pnpm | 10.x | `corepack enable` o `npm install -g pnpm` |
| Docker Desktop | reciente | Provee PostgreSQL 17 y Redis 7 vía Compose |
| Python | >= 3.11 (probado con 3.14) | Para `apps/worker` |
| Ollama | instalación local | Opcional; necesario para diagnóstico y propuestas con IA local |

> **Windows / PowerShell:** si aparece el error "la ejecución de scripts está
> deshabilitada" al ejecutar `pnpm` o `npx`, usa `pnpm.cmd`/`npx.cmd`, ejecuta
> los comandos desde `cmd`, o habilita scripts para tu usuario:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## 2. Instalación

### Opción rápida (recomendada)

Desde la raíz del monorepo:

```bash
pnpm bootstrap
```

El script `scripts/setup.mjs`:

1. Crea `.env` a partir de `.env.example` si no existe.
2. Ejecuta `pnpm install`.
3. Compila los paquetes compartidos.
4. Crea `apps/worker/.venv` e instala las dependencias Python del worker.

### Opción manual

```bash
copy .env.example .env          # Linux/macOS: cp .env.example .env
pnpm install
pnpm build:packages
cd apps/worker
python -m venv .venv
# Windows: .venv\Scripts\python -m pip install -e ".[dev]"
# Linux/macOS: .venv/bin/python -m pip install -e ".[dev]"
```

La configuración de entorno vive en la raíz del monorepo (`.env`). No subas
`.env` ni credenciales reales al repositorio.

### Variables principales

| Variable | Valor local por defecto | Uso |
| --- | --- | --- |
| `NODE_ENV` | `development` | Entorno |
| `API_PORT` | `3001` | Puerto del API NestJS |
| `WEB_URL` | `http://localhost:3000` | Origen permitido por CORS |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api/v1` | URL del API usada por la web |
| `DATABASE_URL` | `postgresql://smartlead:smartlead@localhost:5432/smartlead_ai?schema=public` | Prisma/PostgreSQL |
| `REDIS_URL` | `redis://localhost:6379` | Redis/BullMQ |
| `PYTHON_WORKER_URL` | `http://127.0.0.1:8000` | Servicio FastAPI |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | API HTTP de Ollama |
| `OLLAMA_MODEL` | `qwen3.5:4b` | Debe coincidir con un modelo instalado |
| `HEALTH_CHECK_TIMEOUT_MS` | `1500` | Timeout de comprobaciones de salud |

Notas:

- `NEXT_PUBLIC_API_URL` se inyecta en el bundle de Next.js. Si necesitas
  cambiarlo sin tocar la raíz, crea `apps/web/.env.local` con esa variable;
  el valor por defecto del código ya apunta al API local.
- Reemplaza `OLLAMA_MODEL` por uno de los que aparezcan en `ollama list`.
- Los valores de ejemplo son solo para desarrollo local.

## 3. Infraestructura (PostgreSQL y Redis)

```bash
docker compose up -d
docker compose ps
```

- PostgreSQL: `localhost:5432` (`smartlead` / `smartlead` / base `smartlead_ai`).
- Redis: `localhost:6379`.
- Datos persistentes en volúmenes `postgres_data` y `redis_data`.
- Detener: `docker compose down`. Reiniciar desde cero: `docker compose down -v`.

## 4. Base de datos y Prisma

Con los contenedores activos:

```bash
pnpm db:migrate        # prisma migrate dev (crea/aplica migraciones)
pnpm db:generate       # regenera el cliente si cambias el esquema
pnpm db:studio         # explorador visual de datos
```

- Esquema: `apps/api/prisma/schema.prisma`.
- Cliente generado: `apps/api/src/generated/prisma` (ignorado en Git).
- Si prefieres no crear migraciones interactivas en desarrollo:
  `pnpm --filter @smartlead/api prisma:migrate:deploy`.

## 5. Ejecución de servicios

Abre terminales separadas en la raíz del monorepo.

### API + Web (NestJS + Next.js)

```bash
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:3001/api/v1
- Swagger: http://localhost:3001/docs

También puedes iniciarlos por separado:

```bash
pnpm dev:api
pnpm dev:web
```

### Worker Python (FastAPI)

```bash
pnpm dev:worker
```

- Worker: http://127.0.0.1:8000
- Swagger del worker: http://127.0.0.1:8000/docs
- El script usa `apps/worker/.venv` si existe.

### Ollama

Ollama se ejecuta con tu instalación local (no está en Docker Compose). El
servicio suele quedar activo al iniciar sesión; si no:

```bash
ollama serve
ollama list
ollama pull qwen3.5:4b   # solo si no tienes el modelo configurado
```

Comprueba la configuración con `OLLAMA_BASE_URL=http://127.0.0.1:11434` y
`OLLAMA_MODEL=<modelo instalado>`. No confundas el puerto HTTP con un PID.

## 6. Verificación

```bash
pnpm check:services
```

Muestra el estado del API, el worker y cada dependencia reportada por
`GET /api/v1/health`:

| Servicio | Cómo se comprueba |
| --- | --- |
| PostgreSQL | `SELECT 1` vía Prisma |
| Redis | `PING` vía ioredis |
| Ollama | `GET /api/tags` y presencia del modelo configurado |
| Worker Python | `GET /health` |

El dashboard muestra este mismo estado en tiempo real y se refresca cada 15
segundos. Un estado `degraded` es esperado si algún servicio no está levantado
o si el modelo de Ollama no está instalado; el API sigue funcionando.

## 7. Pruebas y calidad

```bash
pnpm typecheck
pnpm lint
pnpm test                      # pruebas Node (API y paquetes)
```

Pruebas del worker Python:

```bash
# Windows
cd apps/worker
.venv\Scripts\python -m pytest

# Linux/macOS
cd apps/worker
.venv/bin/python -m pytest
```

Para construir todo (paquetes + API + web):

```bash
pnpm build
```

## 8. Solución de problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `pnpm.ps1 ... ejecución de scripts deshabilitada` | Política de PowerShell | Usa `pnpm.cmd` o `cmd`, o habilita `RemoteSigned` para tu usuario |
| `docker: command not found` | Docker Desktop no instalado o fuera del PATH | Instala/inicia Docker Desktop y verifica `docker --version` |
| Dashboard: "API sin conexión" | El API no está corriendo o la URL es incorrecta | Ejecuta `pnpm dev:api`; revisa `NEXT_PUBLIC_API_URL` |
| `/health` marca `database` caído | PostgreSQL no está activo o credenciales incorrectas | `docker compose ps`, revisa `DATABASE_URL` |
| `/health` marca `redis` caído | Redis no está activo | `docker compose ps redis` |
| `/health` marca Ollama `degraded` | Modelo configurado no instalado | `ollama list` y ajusta `OLLAMA_MODEL` |
| `/health` marca `worker` caído | Worker no iniciado o puerto ocupado | `pnpm dev:worker`; revisa `PYTHON_WORKER_URL` |
| `prisma migrate` no conecta | Contenedores detenidos o `DATABASE_URL` errónea | Levanta Docker y revisa `.env` |
| Paquetes compartidos no encontrados | `dist/` sin compilar | `pnpm build:packages` (o usa `pnpm dev`, que ya lo hace) |
| Error de módulo `@smartlead/shared-*` en la web | Se editó un paquete y no se recompiló | Ejecuta `pnpm build:packages` o reinicia `pnpm dev` |

## 9. Primer uso y módulos

1. Levanta PostgreSQL y Redis (`docker compose up -d` o instancias locales en
   `localhost:5432` y `localhost:6379`) y aplica migraciones
   (`pnpm db:migrate`).
2. Inicia API, web y worker (`pnpm dev`, `pnpm dev:worker`) y Ollama.
3. Abre http://localhost:3000: entra directamente en modo personal, sin crear
   cuenta ni iniciar sesión.
4. Usa el dashboard con datos reales y recorre los módulos:
   - **Buscar:** búsquedas guardadas con filtros y ejecución asíncrona por
     conectores autorizados.
   - **Prospectos:** CRUD, ubicaciones, fuentes, duplicados/merge, análisis,
     scoring e IA local.
   - **Análisis:** resumen de análisis, oportunidades y puntuaciones.
   - **Contactos:** contactos, supresiones y comunicaciones con historial.
   - **Propuestas:** creación manual o generación con IA/plantilla.
   - **Campañas:** agrupación de negocios con filtros.
   - **Configuración:** categorías, pesos de scoring, proveedores, modelos
     Ollama y auditoría.

Notas:

- El dashboard consume `GET /api/v1/dashboard/overview`; no usa datos de
  ejemplo.
- Modo personal: el API asigna automáticamente un usuario local `ADMIN`
  (`local@smartlead.ai`) a cada solicitud para mantener auditoría y
  trazabilidad; no se requiere cookie ni token.
- Sin Ollama o sin el modelo configurado, la IA se marca como no disponible y
  las propuestas caen a plantilla determinista.
- Los conectores sin fuente autorizada (`web-directory`, `search-engine`,
  `social-media`) fallan de forma explícita con motivo de cumplimiento; no se
  implementa scraping prohibido, evasión de CAPTCHA ni recolección de
  credenciales.
- El worker valida las URLs contra SSRF antes de inspeccionarlas y etiqueta el
  resultado como heurístico no auditor.
