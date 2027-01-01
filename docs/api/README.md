# API — SmartLead AI

Documentación interactiva (Swagger UI): http://localhost:3001/docs cuando el
API está en ejecución (`SWAGGER_ENABLED=true`, por defecto en desarrollo).

Prefijo global: `/api/v1`.

## Modo personal (sin inicio de sesión)

- La aplicación está pensada para uso personal local: **no requiere crear
  cuenta ni iniciar sesión**.
- El `AuthGuard` global asigna automáticamente a cada solicitud un usuario local
  con rol `ADMIN` (`local@smartlead.ai`, nombre `Uso personal`), creándolo en
  la base de datos si no existe para conservar la trazabilidad de auditoría,
  búsquedas y propuestas.
- La web entra directamente al dashboard sin pedir credenciales y ya no muestra
  la gestión de usuarios.
- Los endpoints de `auth` y `users` se conservan (token HMAC-SHA256, cookie
  `httpOnly`/bearer, roles y hash scrypt) como base para un futuro modo
  multiusuario, pero no son necesarios para operar.
- `GET /api/v1/health`, `GET /api/v1` y las rutas de `auth` son públicos.
- Rate limiting en login/setup y auditoría de acciones en `AuditService`.

## Endpoints

### Aplicación y salud

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/` | Información básica del servicio. |
| `GET` | `/health` | Estado de PostgreSQL, Redis, Ollama y worker (siempre HTTP 200). |

### Autenticación y usuarios

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/auth/setup-status` | Indica si existe un administrador inicial. |
| `POST` | `/auth/setup` | Crea el primer usuario `ADMIN` (solo si no existe). |
| `POST` | `/auth/login` | Inicia sesión y establece la cookie de sesión. |
| `POST` | `/auth/logout` | Cierra sesión y limpia la cookie. |
| `GET` | `/auth/me` | Usuario autenticado actual. |
| `GET` | `/users` | Lista usuarios (ADMIN). |
| `POST` | `/users` | Crea usuario (ADMIN). |
| `PATCH` | `/users/:id` | Actualiza rol/estado/contraseña (ADMIN). |

### Configuración, categorías y auditoría

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/settings` | Configuración efectiva de scoring, proveedores y app. |
| `PATCH` | `/settings/scoring` | Actualiza pesos y umbral de scoring (ADMIN). |
| `PATCH` | `/settings/providers` | Activa/desactiva conectores de descubrimiento (ADMIN). |
| `GET` | `/categories` | Lista categorías. |
| `POST` | `/categories` | Crea categoría (ADMIN/ANALYST). |
| `PATCH` | `/categories/:id` | Edita categoría (ADMIN/ANALYST). |
| `DELETE` | `/categories/:id` | Elimina categoría (ADMIN). |
| `GET` | `/audit` | Consulta registros de auditoría con filtros (ADMIN). |

### Negocios

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/businesses` | Lista con filtros, paginación y ordenamiento. |
| `POST` | `/businesses` | Registra negocio manual con fuente. |
| `GET` | `/businesses/:id` | Detalle con ubicaciones, fuentes, contactos y análisis. |
| `PATCH` | `/businesses/:id` | Actualiza datos del negocio. |
| `PATCH` | `/businesses/:id/status` | Cambia estado comercial. |
| `DELETE` | `/businesses/:id` | Elimina negocio. |
| `POST` | `/businesses/:id/locations` | Agrega ubicación. |
| `PATCH` | `/businesses/:id/locations/:locationId` | Edita ubicación. |
| `DELETE` | `/businesses/:id/locations/:locationId` | Elimina ubicación. |
| `POST` | `/businesses/:id/sources` | Agrega fuente trazable. |
| `DELETE` | `/businesses/:id/sources/:sourceId` | Elimina fuente. |
| `GET` | `/businesses/:id/duplicates` | Sugerencias de duplicados. |
| `POST` | `/businesses/:id/merge` | Fusiona un duplicado en el negocio. |

### Descubrimiento (búsquedas)

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/searches/connectors` | Conectores disponibles y su estado. |
| `GET` | `/searches` | Lista búsquedas guardadas. |
| `POST` | `/searches` | Crea búsqueda con filtros. |
| `GET` | `/searches/:id` | Detalle de búsqueda. |
| `PATCH` | `/searches/:id` | Actualiza búsqueda. |
| `DELETE` | `/searches/:id` | Elimina búsqueda. |
| `POST` | `/searches/:id/execute` | Encola/ejecuta descubrimiento asíncrono. |
| `GET` | `/searches/:id/executions` | Ejecuciones de la búsqueda. |
| `GET` | `/searches/executions/:id` | Detalle de ejecución. |
| `POST` | `/searches/executions/:id/cancel` | Cancela ejecución activa. |

Conectores implementados: `manual` (registros manuales), `openstreetmap`
(Overpass API pública), `official-data`, `web-directory`, `search-engine` y
`social-media`. Los conectores sin fuente autorizada configurada fallan de
forma explícita con el motivo de cumplimiento; no se realiza scraping
prohibido ni evasión de CAPTCHA.

### Análisis, IA y scoring

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/businesses/:id/presence/inspect` | Inspecciona el sitio web (worker SSRF-safe) y guarda evidencia. |
| `POST` | `/businesses/:id/analyze` | Ejecuta reglas, oportunidades, scoring y estado. |
| `GET` | `/businesses/:id/analyses` | Análisis registrados. |
| `GET` | `/businesses/:id/opportunities` | Oportunidades detectadas. |
| `POST` | `/businesses/:id/score` | Recalcula scoring explicable. |
| `GET` | `/businesses/:id/scores` | Histórico de puntuaciones. |
| `GET` | `/analysis/overview` | Resumen de análisis y oportunidades. |
| `GET` | `/analysis/:id` | Detalle de un análisis. |
| `GET` | `/scoring/ml-readiness` | Señales y cobertura para futuro ML. |
| `GET` | `/ai/status` | Disponibilidad de Ollama y modelo configurado. |
| `GET` | `/ai/models` | Configuraciones de modelos. |
| `POST` | `/ai/models` | Crea configuración de modelo (ADMIN). |
| `PATCH` | `/ai/models/:id` | Edita configuración (ADMIN). |
| `DELETE` | `/ai/models/:id` | Elimina configuración (ADMIN). |
| `GET` | `/ai/analyses` | Análisis con IA registrados. |
| `POST` | `/businesses/:id/ai-analyze` | Diagnóstico comercial con Ollama local (ADMIN/ANALYST). |
| `GET` | `/businesses/:id/ai-analyses` | Historial de diagnósticos IA. |

El scoring es determinista y explicable: devuelve puntaje, clasificación,
factores con puntos/máximo/motivo/evidencia y disclaimer. Los pesos viven en
`AppSetting` (`scoring.weights`) con valores por defecto 25/15/20/15/15/10 y
umbral de alto potencial 70.

### Contactos, comunicaciones y propuestas

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/contacts` | Lista contactos con filtro de supresión. |
| `POST` | `/contacts` | Crea contacto. |
| `PATCH` | `/contacts/:id` | Edita contacto. |
| `DELETE` | `/contacts/:id` | Elimina contacto. |
| `GET` | `/businesses/:id/contacts` | Contactos de un negocio. |
| `POST` | `/businesses/:id/contacts` | Crea contacto para un negocio. |
| `GET` | `/communications` | Historial de comunicaciones. |
| `POST` | `/communications` | Registra comunicación; rechaza salientes a suprimidos. |
| `GET` | `/communications/:id` | Detalle de comunicación. |
| `PATCH` | `/communications/:id` | Actualiza comunicación. |
| `DELETE` | `/communications/:id` | Elimina comunicación. |
| `GET` | `/proposals` | Lista propuestas. |
| `POST` | `/proposals` | Crea propuesta manual. |
| `POST` | `/proposals/generate` | Genera propuesta con Ollama o plantilla determinista. |
| `GET` | `/proposals/:id` | Detalle de propuesta. |
| `PATCH` | `/proposals/:id` | Edita propuesta. |
| `DELETE` | `/proposals/:id` | Elimina propuesta. |
| `GET` | `/businesses/:id/proposals` | Propuestas de un negocio. |

Cada creación/actualización de comunicación registra `CommunicationHistory`.
Las comunicaciones salientes actualizan el estado del negocio/contacto a
`CONTACTED`; las entrantes a `RESPONDED`.

### Campañas, supresiones y dashboard

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/campaigns` | Lista campañas. |
| `POST` | `/campaigns` | Crea campaña con filtros. |
| `GET` | `/campaigns/:id` | Detalle con negocios asociados. |
| `PATCH` | `/campaigns/:id` | Actualiza campaña. |
| `DELETE` | `/campaigns/:id` | Elimina campaña. |
| `POST` | `/campaigns/:id/businesses` | Agrega negocios a la campaña. |
| `DELETE` | `/campaigns/:id/businesses/:businessId` | Quita negocio de la campaña. |
| `GET` | `/suppressions` | Lista supresiones activas. |
| `POST` | `/suppressions` | Crea supresión (ADMIN/ANALYST). |
| `POST` | `/suppressions/check` | Comprueba si un valor está suprimido. |
| `POST` | `/suppressions/:id/release` | Libera supresión (ADMIN). |
| `GET` | `/dashboard/overview` | Métricas y actividad reales para el dashboard. |

## Formato de errores

Todos los errores pasan por `HttpExceptionFilter` y responden:

```json
{
  "statusCode": 400,
  "message": "Mensaje legible",
  "error": "BadRequestException",
  "timestamp": "2027-01-01T15:00:00.000Z",
  "path": "/api/v1/..."
}
```

Los errores 500 no exponen detalles internos; se registran en el log del API.

## Seguridad base

- `helmet` para cabeceras HTTP.
- CORS restringido a `WEB_URL` (admite varios orígenes separados por coma) con
  credenciales.
- `ValidationPipe` global con `whitelist`, `forbidNonWhitelisted` y
  `transform`; DTOs validados con `class-validator`.
- `AuthGuard`, `RolesGuard` y `RateLimitGuard` globales.
- Variables de entorno validadas con Zod al arrancar.
- Cookies de sesión `httpOnly`; el frontend usa `credentials: 'include'`.

## Worker Python (servicio interno, puerto 8000)

- `GET /` — información del servicio.
- `GET /health` — estado del worker.
- `POST /analysis/digital-presence` — inspección heurística de un sitio público
  (`{ "url": "https://..." }`). Valida esquema, rechaza credenciales, hosts
  locales/privados/reservados y resoluciones DNS internas en cada redirección;
  limita redirecciones y bytes. La evidencia se etiqueta como heurística no
  auditora.
- `POST /scoring/score` — scoring explicable determinista.
- Swagger UI en `/docs`.
