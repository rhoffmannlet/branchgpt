# Especificación — req-20250606-00002

## Problema

El MVP de BranchGPT (req-20250606-00001) ofrece chat y grafo en **vista dividida fija**, con un tema oscuro funcional pero sin pulido visual uniforme. En sesiones largas o con árboles ramificados, el usuario no puede **enfocarse en una sola vista** (solo chat o solo grafo) sin perder acceso claro a la otra, y la interfaz carece de **consistencia perceptible** en espaciado, jerarquía y controles. Este requerimiento mejora la **experiencia de presentación y layout** sin alterar el modelo de dominio (ramas, grafo, chat, LLM).

## Usuarios / contexto

- **Usuario objetivo:** desarrollador o uso personal local (mismo POC que req-20250606-00001).
- **Contexto de uso:** exploración de ramas conversacionales donde a veces se prioriza **escribir/leer en el chat** y otras veces **orientarse en el grafo**; la vista dividida no siempre es la óptima.
- **Entorno:** aplicación frontend local en el navegador; sin roles, multi-usuario ni backend.
- **Modelo mental:** chat = trabajo, grafo = orientación; ambas vistas siguen existiendo, pero el usuario puede **ocultar temporalmente** una para maximizar la otra.

## Alcance

### Modos de panel

- Tres modos de layout: **`split`** (vista dividida, default), **`graph-only`** (solo grafo) y **`chat-only`** (solo chat).
- Estado `panelLayout` persistido en `uiStore` (clave `branchgpt-ui`); migración transparente para usuarios que solo tengan `graphPanelWidth` guardado.
- `graphPanelWidth` se **conserva** al cambiar de modo y se **restaura** al volver a `split`; rango de resize **25–70 %** como en el MVP, aplicable **solo en split**.
- Resize handle **visible y funcional solo en split**; oculto en `graph-only` y `chat-only`.
- En `chat-only`, `GraphPanel` **desmontado** (transición instantánea); en `graph-only` y `split`, montado.
- Al **re-mostrar** el grafo (volver a `split` o `graph-only` desde `chat-only`), ejecutar **`fitView()`** post-layout para encuadrar el grafo.
- Controles de alternancia de modo en el **header** de la aplicación (junto a Export/Import).
- CTA contextual **«Ver grafo»** en modo `chat-only` → restaura **`split`** (no `graph-only`).
- CTA contextual **«Ver chat»** en modo `graph-only` → restaura **`split`**.
- Cambio de modo **instantáneo** (sin animaciones de transición en v1).
- Accesibilidad básica en toggles de modo: `aria-pressed` y labels descriptivos.

### Refinamiento visual

- Pulido **incremental** del tema oscuro existente (`index.css`): tokens CSS, espaciado, jerarquía tipográfica, botones, estados hover/focus y consistencia de chrome.
- Áreas en alcance: **header**, paneles, chat, controles del grafo, banner de API key y diálogos; **énfasis ligero en chrome y chat**.
- Ajustes menores en nodos React Flow **solo si encajan** con tokens globales; sin rediseño elaborado de nodos en v1.
- Sin nueva paleta, tipografía ni librería de componentes.

### Comportamiento preservado del MVP

- En vista **`split`**, sin regresión: resize de paneles, clic nodo ↔ chat, export/import, ramificación, persistencia de conversación y demás flujos del req-20250606-00001.

## Fuera de alcance

- Atajos de teclado para cambiar de modo o layout.
- Animaciones de transición entre modos de panel.
- Tema claro o conmutador de tema.
- Diseño responsive / breakpoints para móvil.
- Nueva librería de UI (p. ej. shadcn, MUI).
- Rediseño radical de identidad visual (paleta, tipografía, branding).
- Cambios al modelo de dominio, API LLM, ramificación, persistencia de conversación o export/import.
- Backend, autenticación, multi-usuario, sync multi-dispositivo.

## Criterios de aceptación

### Modos de panel

- [ ] La aplicación ofrece tres modos de layout: **split** (default), **graph-only** y **chat-only**.
- [ ] El usuario puede alternar entre los tres modos desde **controles en el header**; el cambio es **inmediato** (sin animación).
- [ ] El modo seleccionado (`panelLayout`) **persiste** entre recargas del navegador (vía `uiStore` persist).
- [ ] Usuarios con estado previo que solo incluya `graphPanelWidth` cargan la app en modo **split** sin error ni pérdida de ancho guardado.
- [ ] En modo **split**, el resize handle entre paneles es **visible y funcional** con rango **25–70 %**.
- [ ] En modos **graph-only** y **chat-only**, el resize handle está **oculto** y no es interactivo.
- [ ] Al cambiar de modo y volver a **split**, el **ancho del panel de grafo** recupera el valor guardado en `graphPanelWidth`.
- [ ] En modo **chat-only**, el componente `GraphPanel` **no está montado** en el DOM.
- [ ] Al pasar de **chat-only** a **split** o **graph-only**, el grafo se re-monta y se ejecuta **`fitView()`** para encuadrar los nodos visibles.
- [ ] En modo **chat-only**, el CTA **«Ver grafo»** restaura la vista **split** (no graph-only).
- [ ] En modo **graph-only**, el CTA **«Ver chat»** restaura la vista **split**.
- [ ] Tras usar **«Ver grafo»** o **«Ver chat»**, el **nodo activo** y la **conversación en curso** se mantienen sin pérdida.
- [ ] Los toggles de modo en el header exponen **labels** y **`aria-pressed`** acorde al modo activo.

### Refinamiento visual

- [ ] La UI mantiene el **tema oscuro** actual (sin tema claro ni conmutador).
- [ ] Header, paneles, área de chat, controles del grafo, banner de API key y diálogos muestran **mejoras perceptibles** de consistencia (espaciado, jerarquía, botones, hover/focus) respecto al MVP.
- [ ] El pulido visual es **incremental**: no introduce paleta ni tipografía nueva ni librería de componentes externa.
- [ ] Chrome del header y panel de chat reciben **énfasis relativo** frente a otras áreas (legibilidad y jerarquía mejoradas).

### No regresión (vista split)

- [ ] En modo **split**, resize de paneles, navegación grafo ↔ chat por clic en nodo, **export/import**, **ramificación** y persistencia de conversación funcionan **igual que en req-20250606-00001**.

## Dependencias

| Dependencia | Descripción |
|-------------|-------------|
| req-20250606-00001 | MVP core implementado: `AppLayout`, `uiStore`, `GraphPanel`, chat, grafo, persistencia. Este req es capa UX sobre ese código. |
| `uiStore` (Zustand + persist) | Extensión con campo `panelLayout`; conservación de `graphPanelWidth`. |
| `index.css` / tokens CSS existentes | Base para refinamiento visual incremental. |
| React Flow (`useReactFlow`) | `fitView()` al re-mostrar grafo tras `chat-only`. |

## Riesgos y supuestos

| Tipo | ID | Descripción |
|------|-----|-------------|
| Supuesto | L1 | Tres modos: `split` (default), `graph-only`, `chat-only`. |
| Supuesto | L2 | `panelLayout` persistido en `uiStore` (`branchgpt-ui`). |
| Supuesto | L3 | `graphPanelWidth` se conserva al cambiar de modo y se restaura en `split`. |
| Supuesto | L4 | Resize handle solo en `split`, rango 25–70 %. |
| Supuesto | L5 | `GraphPanel` desmontado en `chat-only`; `fitView` al re-mostrar en `split`/`graph-only`. |
| Supuesto | L6 | Controles de modo en header junto a Export/Import. |
| Supuesto | L7 | CTA «Ver grafo» en `chat-only` → `setPanelLayout('split')`. |
| Supuesto | L8 | CTA «Ver chat» en `graph-only` → `setPanelLayout('split')`. |
| Supuesto | V1 | Refinamiento incremental del tema oscuro en `index.css`. |
| Supuesto | V2 | Sin nueva paleta, tipografía ni librería de componentes. |
| Supuesto | V3 | Pulido uniforme con énfasis en chrome y chat. |
| Supuesto | V4 | Nodos React Flow: solo ajustes menores alineados a tokens globales. |
| Supuesto | — | Usuario delegó decisiones ambiguas («toma las decisiones»); supuestos L/V validados en alineación ronda 2. |
| Riesgo | — | **Scope creep visual:** mitigado acotando a refinamiento incremental, no rediseño radical. |
| Riesgo | — | **Pérdida de orientación en solo chat:** mitigado con CTA «Ver grafo» que restaura split. |
| Riesgo | — | **Usuario atrapado en solo grafo:** mitigado con simetría CTA «Ver chat» → split. |
| Riesgo | — | **Regresión en split:** mitigado con criterio explícito de no regresión y tests de layout. |

## Preguntas abiertas

- Ninguna de negocio; alineación cerrada con `continuar_con_supuestos`. Detalles de implementación (ubicación exacta de toggles en header, tokens CSS concretos) corresponden al paso TI.
