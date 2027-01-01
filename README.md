# SmartLead AI

### Intelligent Business Prospecting Platform

> Plataforma inteligente de prospección comercial para descubrir negocios, recopilar información pública mediante fuentes autorizadas, analizar su presencia digital e identificar oportunidades comerciales utilizando inteligencia artificial local.

---

## 1. Descripción del proyecto

SmartLead AI es una plataforma de prospección comercial orientada inicialmente al mercado colombiano, con especial interés en Antioquia.

Su objetivo es facilitar la búsqueda de potenciales clientes para servicios profesionales de:

- Desarrollo de software a medida.
- Desarrollo de páginas y aplicaciones web.
- Aplicaciones móviles.
- Aplicaciones de escritorio.
- Automatización de procesos empresariales.
- Sistemas de gestión y administración.
- Análisis de datos y Business Intelligence.
- Integraciones entre plataformas y servicios.
- Soluciones tecnológicas para pequeñas y medianas empresas.

La plataforma permitirá buscar negocios mediante filtros configurables, descubrir información pública, analizar sus características comerciales y tecnológicas, detectar oportunidades y generar propuestas personalizadas utilizando inteligencia artificial.

No debe limitarse a recopilar nombres, teléfonos y correos electrónicos.

Su principal objetivo es identificar oportunidades reales de negocio.

### Filosofía del producto

El sistema debe responder:

1. ¿Qué negocios existen?
2. ¿Dónde están ubicados?
3. ¿Qué presencia digital tienen?
4. ¿Qué herramientas y soluciones tecnológicas utilizan?
5. ¿Qué oportunidades de mejora podemos identificar?
6. ¿Qué servicios podríamos ofrecerles?
7. ¿Qué prospectos tienen mayor potencial comercial?
8. ¿Cómo podemos presentarles una propuesta de valor?

---

## 2. Objetivos y alcance

### Objetivos principales

- Descubrir negocios en Colombia.
- Permitir búsquedas geográficas y por categorías comerciales.
- Obtener información desde distintas fuentes públicas y autorizadas.
- Analizar páginas web y presencia digital.
- Detectar oportunidades comerciales.
- Utilizar inteligencia artificial local para analizar prospectos.
- Implementar un sistema de puntuación comercial.
- Administrar prospectos y contactos.
- Generar mensajes comerciales personalizados.
- Facilitar el seguimiento de oportunidades.

### Alcance geográfico

Primera etapa:

- Colombia.
- Antioquia.
- Medellín y municipios cercanos.

La arquitectura debe permitir incorporar otros departamentos y países sin modificar significativamente la lógica central.

### Tipos de negocios

El sistema no debe estar limitado a una categoría.

Ejemplos:

- Restaurantes.
- Restaurantes de carretera.
- Hoteles.
- Talleres mecánicos.
- Concesionarios.
- Empresas de transporte.
- Comercios minoristas.
- Empresas de alimentación.
- Empresas turísticas.
- Centros médicos.
- Instituciones educativas.
- Empresas de servicios.
- Negocios independientes.

Las categorías deben ser configurables y extensibles.

---

## 3. Arquitectura tecnológica

Implementar una arquitectura monorepo.

### Frontend

- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Radix UI.
- Lucide Icons.
- React Hook Form.
- Zod.
- TanStack Query.
- Zustand cuando sea necesario para estado global.

Responsabilidades:

- Interfaz de usuario.
- Formularios y filtros.
- Visualización de prospectos.
- Panel administrativo.
- Presentación de análisis.
- Gestión de contactos.
- Seguimiento comercial.
- Configuración de integraciones.

### Backend principal

- NestJS.
- TypeScript.
- Prisma ORM.
- PostgreSQL.
- Redis.
- BullMQ.
- Swagger/OpenAPI.

Responsabilidades:

- API REST.
- Gestión de usuarios.
- Autenticación.
- Administración de negocios.
- Gestión de búsquedas.
- Orquestación de trabajos.
- Gestión de prospectos.
- Coordinación con Python.
- Integración con Ollama.
- Gestión de resultados y puntuaciones.
- Gestión comercial.

### Servicio Python

- Python.
- FastAPI para comunicación interna.
- Scrapy para extracción web compatible.
- Playwright para páginas web cuya consulta automatizada esté permitida.
- BeautifulSoup para procesamiento HTML.
- Pandas.
- NumPy.
- scikit-learn.
- Pydantic.

Responsabilidades:

- Recopilación de información autorizada.
- Normalización de datos.
- Extracción de contenido web.
- Análisis técnico de páginas web.
- Procesamiento de información.
- Preparación de datos para IA.
- Cálculos y scoring.
- Modelos de Machine Learning.

### Inteligencia artificial

Utilizar Ollama como servidor local de modelos.

Configuración inicial:

OLLAMA_BASE_URL=http://127.0.0.1:11434

La aplicación debe comunicarse mediante la API HTTP de Ollama.

No utilizar el puerto de forma arbitraria ni confundir el puerto HTTP con el PID del proceso de Ollama.

El modelo debe poder cambiarse mediante configuración.

La integración debe contemplar:

- Comprobación de disponibilidad.
- Consulta de modelos instalados.
- Selección de modelo.
- Envío de prompts.
- Recepción de respuestas.
- Manejo de errores.
- Tiempo máximo de espera configurable.
- Validación de respuestas estructuradas.
- Registro de operaciones.
- Reintentos controlados.

No asumir que todos los modelos instalados tienen las mismas capacidades o disponibilidad de memoria.

---

## 4. Estructura del monorepo

Crear la siguiente estructura:

smartlead-ai/

├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   ├── types/
│   │   │   └── lib/
│   │   └── public/
│   │
│   ├── api/
│   │   └── src/
│   │       ├── modules/
│   │       ├── common/
│   │       ├── config/
│   │       └── main.ts
│   │
│   └── worker/
│       ├── app/
│       │   ├── collectors/
│       │   ├── extractors/
│       │   ├── analyzers/
│       │   ├── processors/
│       │   ├── ml/
│       │   ├── integrations/
│       │   └── main.py
│       └── tests/
│
├── packages/
│   ├── shared-types/
│   ├── shared-config/
│   └── shared-constants/
│
├── infrastructure/
│   ├── docker/
│   ├── postgres/
│   └── redis/
│
├── docs/
│   ├── architecture/
│   ├── api/
│   └── development/
│
├── scripts/
├── .env.example
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
└── README.md

### Organización del código

Separar estrictamente:

- Presentación visual.
- Estructura de páginas.
- Lógica de negocio.
- Comunicación HTTP.
- Validaciones.
- Tipos e interfaces.
- Estado de aplicación.
- Acceso a datos.
- Procesamiento externo.

No implementar componentes gigantes que mezclen todas estas responsabilidades.

Cada módulo debe ser independiente, reutilizable y mantenible.

---

## 5. Módulos funcionales

### 5.1 Dashboard

Mostrar:

- Total de negocios encontrados.
- Negocios analizados.
- Prospectos pendientes.
- Prospectos de alto potencial.
- Prospectos contactables.
- Propuestas generadas.
- Comunicaciones gestionadas.
- Evolución de la actividad comercial.

Incluir gráficos y estadísticas útiles, evitando información decorativa que no aporte valor.

### 5.2 Descubrimiento de negocios

Crear un motor de búsqueda configurable.

Filtros:

- País.
- Departamento.
- Municipio.
- Ciudad.
- Categoría comercial.
- Subcategoría.
- Palabras clave.
- Tipo de establecimiento.
- Presencia de página web.
- Presencia de redes sociales.
- Disponibilidad de canales de contacto.
- Características de presencia digital.

Permitir combinar filtros.

Las búsquedas deben poder guardarse y ejecutarse nuevamente.

### 5.3 Motor de recopilación

Implementar un sistema modular de conectores.

Cada fuente debe tener su propio adaptador.

Fuentes previstas:

- Páginas web empresariales.
- Directorios comerciales.
- Buscadores.
- APIs oficiales.
- Información pública de redes sociales mediante mecanismos permitidos.

Diseñar adaptadores independientes para cada proveedor.

Cada adaptador debe implementar una interfaz común con operaciones como:

- searchBusinesses()
- getBusinessDetails()
- getSourceMetadata()
- validateAvailability()

Los métodos definitivos deberán adaptarse a las capacidades reales de cada proveedor.

**Restricciones obligatorias:**

No implementar extracción automatizada no autorizada de Facebook, Instagram o LinkedIn.

No evadir CAPTCHA, autenticación, bloqueos, límites de solicitudes ni controles de acceso.

No utilizar cuentas personales para automatizar extracción masiva.

No almacenar credenciales personales de redes sociales para superar restricciones.

Respetar condiciones de uso, permisos, licencias, robots.txt cuando corresponda y límites establecidos por cada proveedor.

Si una fuente no permite el acceso necesario, debe marcarse como no disponible y ofrecerse una alternativa compatible.

La integración con redes sociales debe realizarse mediante APIs oficiales y permisos aplicables, sin asumir que estas permiten descubrir o extraer cualquier perfil público.

### 5.4 Normalización y deduplicación

Los resultados pueden proceder de varias fuentes.

Implementar:

- Normalización de nombres.
- Normalización de teléfonos.
- Normalización de dominios.
- Identificación de negocios duplicados.
- Comparación de direcciones.
- Asociación de fuentes.
- Registro de fecha de recopilación.

No eliminar registros automáticamente cuando exista incertidumbre sobre si dos resultados corresponden al mismo negocio.

### 5.5 Análisis de presencia digital

Crear un módulo que inspeccione sitios web empresariales accesibles.

Evaluaciones:

- Disponibilidad del sitio.
- Diseño responsive.
- Experiencia móvil.
- Información de contacto.
- Formularios.
- Catálogo de productos.
- Menú digital.
- Reservas.
- Pedidos.
- Funcionalidades comerciales.
- Rendimiento.
- Accesibilidad básica.
- Presencia de HTTPS.
- Tecnologías identificables.
- Posibilidades de automatización.

Diferenciar entre:

- Funcionalidad confirmada.
- Funcionalidad no detectada.
- Información insuficiente.
- Información no verificable.

Nunca interpretar automáticamente la ausencia de evidencia como evidencia de inexistencia.

### 5.6 Inteligencia artificial

Integrar Ollama.

Crear un módulo independiente encargado de:

- Analizar información recopilada.
- Clasificar negocios.
- Identificar oportunidades.
- Proponer servicios tecnológicos.
- Generar diagnósticos comerciales.
- Redactar propuestas personalizadas.
- Explicar por qué una oportunidad resulta interesante.

Los resultados deben estructurarse en JSON validado.

Cada recomendación debe incluir:

- Oportunidad identificada.
- Evidencia disponible.
- Servicio sugerido.
- Beneficio potencial.
- Nivel de confianza.
- Información faltante.

La IA no debe inventar funcionalidades, problemas, estadísticas, contactos ni características de los negocios.

Debe reconocer expresamente cuando no existe información suficiente.

### 5.7 Scoring comercial

Implementar inicialmente un sistema de puntuación basado en reglas.

Rango: 0 a 100.

Factores configurables:

- Oportunidades tecnológicas identificadas.
- Calidad de la información recopilada.
- Presencia digital.
- Posibilidad de establecer contacto comercial.
- Compatibilidad con los servicios ofrecidos.
- Evidencias de necesidades potenciales.

La puntuación debe ser explicable.

No confundir una puntuación alta con una probabilidad demostrada de conseguir un cliente.

Preparar la arquitectura para implementar Machine Learning posteriormente, utilizando resultados históricos de contactos y conversiones.

No entrenar modelos sin suficientes datos etiquetados.

### 5.8 Gestión de prospectos

Cada negocio tendrá una ficha con:

- Nombre.
- Categoría.
- Ubicación.
- Descripción.
- Página web.
- Redes sociales identificadas.
- Información comercial de contacto.
- Fuentes.
- Fecha de recopilación.
- Diagnóstico.
- Oportunidades.
- Puntuación.
- Estado comercial.
- Notas internas.

Estados:

- Nuevo.
- Pendiente de análisis.
- Analizado.
- Alto potencial.
- Pendiente de contacto.
- Contactado.
- Respondió.
- Reunión.
- Propuesta enviada.
- Cliente.
- No interesado.
- Descartado.

### 5.9 Generación de propuestas

Utilizar IA para redactar mensajes comerciales personalizados.

El mensaje debe:

- Presentar una observación concreta.
- Referenciar una oportunidad verificable.
- Explicar cómo podría ayudar una solución tecnológica.
- Presentar brevemente los servicios.
- Mantener un tono profesional y humano.
- Evitar mensajes genéricos y agresivos.

El usuario debe poder editar el contenido.

No enviar comunicaciones automáticamente.

### 5.10 Contactos y comunicaciones

Administrar datos comerciales de contacto obtenidos legítimamente.

Registrar:

- Tipo de contacto.
- Fuente.
- Fecha de recopilación.
- Estado de verificación.
- Permisos o condiciones de uso aplicables.
- Historial de comunicaciones.
- Exclusiones y solicitudes de no contacto.

El sistema debe permitir copiar mensajes y abrir el cliente de correo para gestionar manualmente las comunicaciones.

---

## 6. Base de datos

Utilizar PostgreSQL con Prisma.

Entidades principales:

- User
- Business
- BusinessCategory
- BusinessLocation
- BusinessSource
- Search
- SearchFilter
- SearchExecution
- ScrapingJob
- DigitalPresence
- BusinessAnalysis
- Opportunity
- LeadScore
- Contact
- ContactSource
- Proposal
- Communication
- CommunicationHistory
- AIAnalysis
- ModelConfiguration
- AuditLog
- SuppressionRecord

Las relaciones deben diseñarse correctamente.

Un negocio puede tener varias fuentes, varios contactos, múltiples análisis y múltiples oportunidades.

Conservar trazabilidad de los datos y sus fuentes.

No almacenar información personal innecesaria.

---

## 7. Procesamiento asíncrono

Utilizar Redis y BullMQ.

Las búsquedas pueden generar múltiples trabajos.

Flujo:

1. Usuario configura una búsqueda.
2. Backend valida los filtros.
3. Se crea una ejecución.
4. Se generan trabajos para los conectores disponibles.
5. Los workers procesan las fuentes.
6. Los resultados se normalizan.
7. Se identifican duplicados.
8. Se guardan los negocios.
9. Se ejecuta el análisis cuando corresponda.
10. Se actualiza el estado de la búsqueda.
11. El frontend recibe los avances.

Implementar:

- Estados de ejecución.
- Porcentaje de progreso.
- Registro de errores.
- Reintentos controlados.
- Límites de concurrencia.
- Cancelación de trabajos cuando sea viable.
- Protección contra duplicados.

No bloquear las solicitudes HTTP esperando que finalicen procesos largos.

---

## 8. Diseño UI/UX

La experiencia de usuario es una prioridad del proyecto.

### Identidad visual

Estilo: Dark Premium SaaS.

Paleta:

- Grafito: #111318
- Azul oscuro: #182333
- Verde eléctrico: #16C784
- Texto principal: #E8EDF3
- Texto secundario: #9AA5B1
- Superficies: tonos oscuros diferenciados.

### Principios de diseño

- Interfaz limpia.
- Navegación intuitiva.
- Diseño moderno.
- Responsive.
- Jerarquía visual clara.
- Tipografía legible.
- Espaciado consistente.
- Componentes reutilizables.
- Animaciones discretas.
- Feedback inmediato.
- Estados de carga.
- Mensajes de error comprensibles.

Evitar saturar las pantallas con información.

Utilizar tarjetas, tablas, filtros, gráficos y paneles laterales cuando aporten valor.

### Navegación

- Dashboard.
- Buscar negocios.
- Prospectos.
- Análisis.
- Contactos.
- Propuestas.
- Campañas.
- Configuración.

### Funcionalidades UX

- Filtros dinámicos.
- Búsqueda por texto.
- Autocompletado.
- Selección múltiple.
- Filtros combinables.
- Guardado de búsquedas.
- Paginación.
- Ordenamiento.
- Vistas de tabla y tarjetas.
- Indicadores de progreso.
- Notificaciones.
- Confirmaciones para operaciones importantes.

El usuario debe comprender fácilmente qué está haciendo cada función.

No diseñar únicamente para desarrolladores.

---

## 9. Seguridad y privacidad

Implementar desde el principio:

- Validación de entradas.
- Protección de endpoints.
- Gestión segura de credenciales.
- Variables de entorno.
- Registro de operaciones.
- Control de acceso.
- Límites de solicitudes.
- Validación de URLs.
- Protección contra SSRF.
- Restricciones de red para workers.
- Protección de datos personales.
- Trazabilidad de fuentes.
- Eliminación de datos cuando corresponda.
- Gestión de exclusiones comerciales.

El proyecto debe respetar la legislación colombiana aplicable, especialmente la Ley 1581 de 2012 y las disposiciones aplicables a publicidad y prospección comercial.

La información pública no debe tratarse automáticamente como información libre de restricciones.

Implementar controles de privacidad y cumplimiento desde el diseño.

---

## 10. Variables de entorno

Crear `.env.example`.

Incluir como mínimo:

DATABASE_URL=
REDIS_URL=
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=
API_PORT=
WEB_URL=
PYTHON_WORKER_URL=
NODE_ENV=development

Incluir variables adicionales para proveedores externos cuando se integren.

No guardar claves privadas en el repositorio.

No incluir credenciales reales en archivos de ejemplo.

---

## 11. Ejecución local

El sistema debe poder ejecutarse localmente.

Preparar Docker Compose para PostgreSQL y Redis.

Ollama se ejecutará mediante su instalación local existente.

Documentar:

- Requisitos previos.
- Instalación de dependencias.
- Configuración de variables.
- Inicialización de base de datos.
- Migraciones.
- Ejecución de frontend.
- Ejecución de backend.
- Ejecución de workers.
- Conexión con Ollama.
- Verificación de servicios.
- Solución de errores frecuentes.

No depender de servicios comerciales de pago para el funcionamiento básico.

Las integraciones externas deben poder activarse o desactivarse mediante configuración.

---

## 12. Pruebas

Implementar:

- Pruebas unitarias.
- Pruebas de integración.
- Pruebas de API.
- Pruebas de componentes.
- Pruebas de validaciones.
- Pruebas de deduplicación.
- Pruebas de conectores.
- Pruebas de integración con Ollama mediante mocks y pruebas locales.

Utilizar Jest o Vitest según corresponda.

Incluir pruebas de los procesos de extracción y análisis sin realizar solicitudes masivas a proveedores externos.

---

## 13. Etapas de desarrollo

### Fase 1: Fundación

- Crear monorepo.
- Configurar pnpm.
- Configurar Next.js.
- Configurar NestJS.
- Configurar Python.
- Configurar PostgreSQL.
- Configurar Redis.
- Configurar Docker Compose.
- Crear documentación inicial.
- Establecer sistema de diseño.

### Fase 2: Gestión de negocios

- Modelo de datos.
- CRUD de negocios.
- Categorías.
- Ubicaciones.
- Fuentes.
- Filtros.
- Dashboard inicial.

### Fase 3: Descubrimiento

- Motor de búsqueda.
- Conectores.
- Trabajos asíncronos.
- Normalización.
- Deduplicación.
- Seguimiento de ejecuciones.

### Fase 4: Análisis

- Inspección de sitios web.
- Análisis de presencia digital.
- Extracción de características.
- Registro de evidencias.

### Fase 5: Inteligencia artificial

- Integración Ollama.
- Selección de modelos.
- Prompts estructurados.
- Diagnóstico comercial.
- Detección de oportunidades.
- Generación de recomendaciones.

### Fase 6: Scoring

- Sistema de puntuación.
- Clasificación.
- Explicabilidad.
- Preparación para Machine Learning.

### Fase 7: Gestión comercial

- Contactos.
- Propuestas.
- Mensajes personalizados.
- Historial.
- Seguimiento.
- Revisión manual.

### Fase 8: Optimización

- Mejoras UX.
- Rendimiento.
- Seguridad.
- Pruebas.
- Documentación.
- Preparación para despliegue futuro.

---

## 14. Reglas de desarrollo para el agente de programación

1. No desarrollar toda la aplicación en un único archivo.
2. Mantener separación entre lógica, presentación y estructura.
3. Utilizar TypeScript con tipado estricto.
4. Mantener módulos independientes.
5. Evitar duplicación de código.
6. Utilizar componentes reutilizables.
7. Documentar interfaces y servicios importantes.
8. Implementar validaciones en frontend y backend.
9. No introducir dependencias innecesarias.
10. No utilizar servicios de pago sin autorización.
11. No implementar scraping prohibido.
12. No inventar información de negocios.
13. Mantener trazabilidad de los datos.
14. Implementar pruebas por módulo.
15. No dejar funcionalidades críticas como simples placeholders sin documentarlo.
16. No romper funcionalidades existentes al agregar nuevos módulos.
17. Mantener actualizada la documentación.
18. Informar qué archivos se crean o modifican.
19. Explicar cómo ejecutar cada funcionalidad.
20. Trabajar por fases y verificar cada fase antes de avanzar.

### Prioridad de desarrollo

Primero construir una base funcional y mantenible.

No implementar integraciones complejas antes de tener listos los módulos fundamentales.

---

## 15. Resultado esperado

SmartLead AI debe convertirse en una herramienta local de inteligencia comercial capaz de:

1. Buscar negocios mediante filtros.
2. Descubrir información de distintas fuentes.
3. Unificar y organizar resultados.
4. Analizar presencia digital.
5. Detectar oportunidades comerciales.
6. Utilizar IA local para generar diagnósticos.
7. Clasificar prospectos.
8. Generar propuestas personalizadas.
9. Facilitar el contacto comercial.
10. Aprender progresivamente de los resultados obtenidos.

**Principio fundamental:**

SmartLead AI no debe limitarse a encontrar negocios. Debe ayudar a identificar cuáles podrían necesitar soluciones tecnológicas, explicar por qué y facilitar una aproximación comercial profesional, fundamentada y personalizada.

---

## 16. Estado de implementación

### Fases 1–8 completadas

- **Fase 1 · Fundación:** monorepo pnpm con `apps/web` (Next.js 16 + React 19 +
  Tailwind CSS 4), `apps/api` (NestJS 12 + Prisma 7 con adaptador `pg`) y
  `apps/worker` (FastAPI). Paquetes `shared-constants`, `shared-types` y
  `shared-config`; PostgreSQL 17 y Redis 7 en `docker-compose.yml`; sistema de
  diseño "Dark Premium SaaS"; verificación real de servicios.
- **Fase 2 · Negocios:** CRUD, categorías, ubicaciones, fuentes trazables,
  filtros, estados comerciales, detección de duplicados y fusión manual,
  dashboard con métricas reales.
- **Fase 3 · Descubrimiento:** búsquedas guardadas, conectores autorizados
  (`manual`, `openstreetmap`, `official-data`), conectores no autorizados con
  fallo explícito de cumplimiento, ejecuciones asíncronas con BullMQ (respaldo
  directo sin Redis), normalización, deduplicación y seguimiento/cancelación.
- **Fase 4 · Análisis:** inspección web SSRF-safe en el worker, evidencia
  heurística etiquetada como no auditora, análisis por reglas, oportunidades
  con evidencia y registro de análisis.
- **Fase 5 · IA local:** integración Ollama, configuraciones de modelos,
  prompts estructurados, diagnóstico comercial y generación de propuestas con
  respaldo determinista.
- **Fase 6 · Scoring:** sistema explicable y determinista en el worker y en el
  API, pesos configurables, clasificaciones, umbral de alto potencial y
  endpoint de preparación para ML.
- **Fase 7 · Gestión comercial:** contactos, comunicaciones con historial y
  bloqueo por supresiones, propuestas, campañas con negocios asociados y
  seguimiento de estados.
- **Fase 8 · Optimización:** modo personal sin inicio de sesión obligatorio
  (usuario local automático con permisos completos), rate limiting, auditoría,
  validación estricta, pruebas, documentación actualizada y compilación de
  producción verificada. Los endpoints internos de usuarios/autenticación se
  conservan pero la interfaz ya no solicita cuenta ni acceso.

### Inicio rápido

```bash
pnpm bootstrap
docker compose up -d
pnpm db:migrate
pnpm dev          # API (3001) + Web (3000)
pnpm dev:worker   # Worker Python (8000)
```

Luego abre http://localhost:3000: la aplicación entra directamente en modo
personal, sin crear cuenta ni iniciar sesión. Ollama debe tener instalado el
modelo configurado en `OLLAMA_MODEL` (por defecto `qwen3.5:4b`).

### Verificación local

```bash
pnpm lint
pnpm typecheck
pnpm test          # pruebas Node del API y paquetes
pnpm build         # paquetes + API + web en producción
cd apps/worker
.venv\Scripts\python -m pytest
.venv\Scripts\python -m ruff check .
```

El API expone Swagger en http://localhost:3001/docs y el worker en
http://127.0.0.1:8000/docs.

### Limitaciones conocidas

- Se requiere PostgreSQL y Redis activos para las operaciones de datos; sin
  ellos `/health` responde `degraded` y las rutas de negocio devuelven error.
- Los conectores `web-directory`, `search-engine` y `social-media` no tienen
  fuente autorizada implementada y fallan explícitamente por cumplimiento.
- El análisis de presencia digital es heurístico (no una auditoría real) y no
  sustituye validación humana.
- Sin Ollama o con el modelo no instalado, el diagnóstico IA se informa como no
  disponible y las propuestas usan plantilla determinista.

Guía detallada: [docs/development/local-setup.md](docs/development/local-setup.md)
Arquitectura: [docs/architecture/overview.md](docs/architecture/overview.md)
Sistema de diseño: [docs/development/design-system.md](docs/development/design-system.md)
API: [docs/api/README.md](docs/api/README.md)