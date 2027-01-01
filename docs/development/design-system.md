# Sistema de diseño

Identidad definida en el README: **Dark Premium SaaS** para una herramienta de
inteligencia comercial. Los tokens viven en
`apps/web/src/styles/tokens.css` (Tailwind CSS 4, `@theme`).

## Paleta

| Token | Hex | Uso |
| --- | --- | --- |
| `--color-graphite-950` | `#0B0D11` | Fondo base de la aplicación |
| `--color-graphite-900` | `#111318` | Sidebar y superficies base (grafito oficial) |
| `--color-graphite-800` | `#161B23` | Superficies elevadas |
| `--color-navy-900` | `#131C29` | Tarjeta destacada y acentos de superficie |
| `--color-navy-800` | `#182333` | Azul oscuro oficial (marca, bordes activos) |
| `--color-signal-500` | `#16C784` | Verde eléctrico: acciones primarias, estados activos |
| `--color-signal-400` | `#3DDB9C` | Hover/realce del verde |
| `--color-signal-600` | `#0E9D68` | Estado presionado |
| `--color-ink-100` | `#E8EDF3` | Texto principal |
| `--color-ink-300` | `#C2CBD6` | Texto secundario fuerte |
| `--color-ink-400` | `#9AA5B1` | Texto secundario oficial |
| `--color-ink-500` | `#74808E` | Texto auxiliar y metadatos |
| `--color-surface` | `#141920` | Fondo de tarjetas |
| `--color-line` | `#232B37` | Bordes/divisores |
| `--color-data-blue` | `#5B8FD9` | Serie de datos "Análisis" en gráficos |

Estados semánticos: verde (`signal`) para activo/operativo, ámbar para
degradado, rojo para caído/error, azul cielo para información/vista previa.

## Tipografía

- Familia única: **Manrope Variable** (`@fontsource-variable/manrope`,
  instalada localmente, sin peticiones a CDN).
- Títulos: `font-semibold`, `tracking-tight`.
- Cifras y métricas: `tabular-nums`.
- Código y comandos: `font-mono` del sistema.
- Escala base: 12 / 14 / 16 / 18 / 24 / 30 px; títulos de página 24–30 px.
- Sin etiquetas en mayúsculas sostenidas ni eyebrows decorativos.

## Layout y componentes

- Shell: sidebar fija de 272 px en escritorio; en móvil, cabecera con menú
  `Sheet` (Radix Dialog) deslizable.
- Contenido máximo 1360 px con padding responsivo (16 → 24 → 40 px).
- Radios: tarjetas `rounded-2xl` (16 px), controles `rounded-lg` (8 px),
  insignias `rounded-full`.
- Superficies: borde `white/[0.07]`, fondo `surface`, sombra `shadow-panel`
  discreta. Sin sombras difusas decorativas ni gradientes de relleno.
- Componentes base en `apps/web/src/components/ui/`:
  `Button` (CVA + Radix Slot), `Card`, `Badge`, `Sheet`.
- Componentes de layout en `apps/web/src/components/layout/`:
  `AppShell`, `Brand`, `SidebarNav`, `MobileNav`, `PageHeader`,
  `SectionPlaceholder`.
- La única pieza "firma" visual es la marca de radar (arcos + punto verde) y
  el anillo concéntrico sutil en la tarjeta destacada de métricas; el resto
  del interfaz es silencioso y denso en información útil.

## Accesibilidad

- Contraste alto texto/fondo (ink-100 sobre grafito/superficie).
- Enlace "Saltar al contenido" al inicio del shell.
- `aria-current="page"` en la navegación activa; `aria-label` en iconos e
  interruptores; estado no comunicado solo por color (texto de estado visible).
- Foco visible con `outline` verde de 2 px.
- Ficha de gráfico con `role="img"`, `aria-label` y lista alternativa para
  lectores de pantalla.
- Movimiento reducido respetado con `prefers-reduced-motion`.
- La navegación móvil usa Radix Dialog (foco atrapado, Escape, título y
  descripción accesibles).

## Datos y estados

- Cargando: texto "Comprobando…" y punto pulsante.
- Error: bloque `role="alert"` con explicación y comando para resolverlo.
- Vacío / vista previa: insignia explícita ("Vista previa") y nota de fase.
- Estados de servicio: Activo, Degradado, Sin conexión, No configurado.
