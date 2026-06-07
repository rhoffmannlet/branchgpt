# Alineación — req-20250606-00002

## Resultado

`continuar_con_supuestos` — el usuario respondió **"toma las decisiones"** (confiar en el sistema). Supuestos documentados abajo validados por experto-negocio y experto-ti en ronda 2.

## Resumen del requerimiento (entendido)

Mejora de **experiencia visual y de layout** sobre el MVP de BranchGPT (req-20250606-00001), sin alterar el modelo de dominio (ramas, grafo, chat, LLM). Dos frentes:

1. **Refinamiento visual** del tema oscuro actual: espaciado, jerarquía, botones, legibilidad y consistencia de chrome.
2. **Modos de panel**: permitir vista dividida (actual), solo grafo o solo chat, con persistencia de preferencias y controles claros en el header.

Requerimiento **independiente** del core funcional; capa UX/presentación sobre `AppLayout`, `uiStore` y `index.css`.

## Consideraciones de negocio

- Refuerza el principio de dominio: **chat = trabajo, grafo = orientación**; no elimina vistas, solo permite enfocarse en una.
- Usuario objetivo: mismo POC (desarrollador / uso personal local); sin roles ni multi-usuario.
- En **solo chat**, acceso al grafo es crítico para no perder orientación en árboles ramificados.
- En **solo grafo**, debe existir simetría: control **"Ver chat"** para volver al trabajo sin quedar atrapado.
- Riesgo de scope creep en lo visual mitigado acotando a refinamiento incremental, no rediseño radical.
- En vista dividida, el comportamiento existente (resize, clic nodo ↔ chat, export/import, ramificar) **no debe regresar**.

## Consideraciones técnicas (TI)

- **Viabilidad alta**; extensión natural de `uiStore` (Zustand + persist) y grid condicional en `AppLayout`.
- Nuevo campo `panelLayout: 'split' | 'graph-only' | 'chat-only'`; default `split`; migración transparente para usuarios con solo `graphPanelWidth` guardado.
- `graphPanelWidth` se conserva al cambiar de modo; solo aplica en `split`; resize handle oculto fuera de split.
- En `chat-only`, desmontar `GraphPanel` (transición instantánea); al volver a `split`/`graph-only`, `fitView()` post-layout vía `useReactFlow`.
- Controles de modo en `app-header`; CTA contextual en paneles cuando aplica.
- Mejora visual: pulido de variables CSS y componentes existentes; sin librería de UI, sin animaciones, sin atajos de teclado en v1.
- Tests planificables: unitarios de `uiStore` (transiciones + persistencia) y render condicional del layout.

## Preguntas y respuestas

| # | Pregunta | Respuesta |
|---|----------|-----------|
| 1 | ¿Tres modos (split + solo grafo + solo chat)? | **Sí** — supuesto acordado. |
| 2 | ¿Persistir modo entre sesiones? | **Sí** — vía `uiStore` persist. |
| 3 | ¿Alcance de mejora visual? | **Opción A** — refinamiento del tema actual; sin rediseño radical de paleta/tipografía. |
| 4 | ¿Prioridad visual? | Todo por igual, con **énfasis ligero en chrome y chat**. |
| 5 | ¿Ubicación de controles? | **Header** — control claro para alternar vista. |
| 6 | ¿Navegación en solo chat sin grafo visible? | Botón **"Ver grafo"** en header; restaura vista **split** (no graph-only). |
| 7 | ¿Transición al cambiar modo? | **Instantánea** — sin animación compleja en v1. |
| 8 | ¿Atajos de teclado? | **No en v1** — fuera de alcance salvo trivial. |
| 9 | ¿Simetría en solo grafo? | Botón **"Ver chat"** equivalente; restaura **split**. |
| 10 | (delegación general) | Usuario: **"toma las decisiones"** — sistema documenta supuestos razonables. |

## Supuestos acordados

### Layout y paneles (L1–L8)

- **L1:** Tres modos: `split` (default), `graph-only`, `chat-only`.
- **L2:** Estado `panelLayout` persistido en `uiStore` (`branchgpt-ui`).
- **L3:** `graphPanelWidth` se conserva al cambiar de modo; se restaura al volver a `split`.
- **L4:** Resize handle visible y funcional **solo en split** (25–70 % como hoy).
- **L5:** En `chat-only`, `GraphPanel` desmontado; en `graph-only`/`split`, montado con `fitView` al re-mostrar.
- **L6:** Controles de modo en **header** (junto a Export/Import).
- **L7:** En `chat-only`, CTA **"Ver grafo"** → `setPanelLayout('split')`.
- **L8:** En `graph-only`, CTA **"Ver chat"** → `setPanelLayout('split')`.

### Visual (V1–V4)

- **V1:** Refinamiento incremental del tema oscuro existente (`index.css`); tokens, espaciado, botones, estados hover/focus.
- **V2:** Sin nueva paleta, tipografía ni librería de componentes.
- **V3:** Áreas en alcance: header, paneles, chat, controles del grafo, banner API key, diálogos — pulido uniforme con énfasis en chrome y chat.
- **V4:** Sin rediseño elaborado de nodos React Flow en v1 (solo ajustes menores si encajan con tokens globales).

### Alcance IN / OUT

| **IN (v1)** | **OUT (v1)** |
|---|---|
| Modos split / graph-only / chat-only | Atajos de teclado |
| Persistencia de modo y ancho de panel | Animaciones de transición |
| Controles en header + CTA contextuales | Tema claro / conmutador de tema |
| Refinamiento visual CSS incremental | Responsive móvil / breakpoints |
| `fitView` al re-mostrar grafo | Nueva librería de UI |
| Accesibilidad básica en toggles (`aria-pressed`, labels) | Rediseño radical de identidad visual |

## Criterios de éxito

- El usuario alterna entre **vista dividida**, **solo grafo** y **solo chat** desde el header, con cambio **inmediato**.
- El **modo de vista** **persiste** entre recargas del navegador.
- En **solo chat**, **"Ver grafo"** restaura split **sin perder** nodo activo ni conversación.
- En **solo grafo**, **"Ver chat"** restaura split para retomar el trabajo.
- La UI muestra **mejoras perceptibles** de consistencia visual manteniendo el tema oscuro actual.
- En **vista dividida**, resize, navegación grafo ↔ chat, export/import y ramificación **siguen funcionando** como en el MVP.

## Notas de cierre

Alineación cerrada tras una ronda de preguntas y delegación explícita del usuario al sistema. Ronda 2 de expertos validó supuestos sin dudas bloqueantes. Se añadió supuesto de simetría **"Ver chat"** en graph-only por recomendación de negocio.

## Decisión de continuar

_Pendiente — usuario debe confirmar invocación de coordinador-implementacion._
