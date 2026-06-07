# Resumen de negocio — req-20250606-00002

## Objetivo de negocio

Mejorar la **usabilidad y percepción de calidad** del POC de BranchGPT permitiendo que el usuario **enfoque su atención** en chat o grafo según la tarea, sin romper el principio de dominio «chat = trabajo, grafo = orientación». Complementa el MVP (req-20250606-00001) con una capa de **layout flexible y pulido visual incremental**, reforzando la propuesta de valor de navegación ramificada sin ampliar el alcance funcional del core.

## Alineación con base de negocio

| Principio (`base.md`) | Cómo se cumple en este req |
|------------------------|----------------------------|
| Dos vistas: chat (trabajo) y grafo (orientación) | Se mantienen ambas vistas; los modos solo **ocultan temporalmente** una, con CTAs que restauran **split** para no perder acceso. |
| Nodo = unidad de conversación | Sin cambio de modelo; nodo activo y conversación se preservan al cambiar de modo. |
| Usuario: desarrollador / uso personal | Mismo POC local; sin roles ni multi-usuario. |
| Persistencia local en navegador | Se extiende la preferencia de **layout de panel** (`panelLayout`) y se conserva `graphPanelWidth`. |
| Fuera de alcance POC (backend, auth, sync) | Confirmado: este req no introduce backend ni sync; solo UX en frontend. |
| Visión: ramificar y navegar visualmente | Modo solo grafo favorece orientación en árboles grandes; modo solo chat favorece escritura/lectura intensa. |

## Decisiones de dominio

1. **Tres modos de panel** (L1, Q1): `split` (default), `graph-only`, `chat-only` — no se elimina ninguna vista del producto, solo se maximiza una u otra.
2. **Persistencia de preferencia de layout** (L2, Q2): el modo elegido sobrevive recargas; coherente con POC orientado a sesiones largas de exploración.
3. **Ancho de panel independiente del modo** (L3): `graphPanelWidth` se conserva al alternar modos para que volver a split recupere la configuración previa del usuario.
4. **Resize solo en split** (L4): redimensionar paneles solo tiene sentido cuando ambos están visibles; evita controles huérfanos en modos de un solo panel.
5. **CTAs restauran split, no el modo opuesto** (L7, L8, Q6, Q9): «Ver grafo» y «Ver chat» llevan a **vista dividida**, no a graph-only/chat-only cruzado — el usuario recupera **trabajo + orientación** a la vez, no solo la vista que faltaba.
6. **Simetría chat ↔ grafo** (Q9, nota de cierre): en graph-only debe existir «Ver chat» equivalente a «Ver grafo» en chat-only; evita quedar atrapado en una sola vista.
7. **Transición instantánea** (Q7): sin animaciones en v1; prioridad a claridad y velocidad en POC.
8. **Sin atajos de teclado en v1** (Q8): fuera de alcance salvo trivial; controles explícitos en header y CTAs contextuales.
9. **Refinamiento visual incremental** (V1–V4, Q3, Q4): pulido del tema oscuro actual con énfasis en chrome y chat; sin rediseño de identidad ni librería UI nueva.
10. **No regresión del MVP en split** (consideración de negocio): resize, navegación nodo ↔ chat, export/import y ramificación deben seguir operando como antes.
11. **Requerimiento independiente del core** (objetivos.md): no modifica ramificación, contexto por rama ni integración LLM; es capa de presentación sobre `AppLayout`, `uiStore` e `index.css`.
12. **Delegación del usuario** (Q10): ante ambigüedades menores, el sistema documentó supuestos razonables validados en ronda 2 de expertos.

## Impacto en el producto

### Flujos de usuario nuevos o modificados

1. **Enfocarse en el chat:** el usuario cambia a `chat-only` desde el header → panel de chat a pantalla completa → si necesita orientarse, pulsa **«Ver grafo»** → vuelve a **split** con nodo activo y conversación intactos.
2. **Enfocarse en el grafo:** el usuario cambia a `graph-only` → grafo a pantalla completa con `fitView` al mostrarse → para retomar el trabajo, pulsa **«Ver chat»** → vuelve a **split**.
3. **Trabajo habitual en split:** comportamiento equivalente al MVP; resize y navegación sin cambios; preferencia de ancho persistida.
4. **Sesión reanudada:** al abrir la app, se restaura el último `panelLayout` y el `graphPanelWidth` guardado.

### Experiencia diferencial reforzada

- El principio **chat = trabajo, grafo = orientación** se refuerza: el usuario elige cuándo priorizar cada rol sin renunciar al otro gracias a los CTAs que restauran split.
- En árboles ramificados, **solo chat** sin perder acceso al grafo reduce fricción cognitiva; **solo grafo** facilita revisar la estructura del árbol antes de retomar una rama.
- El **refinamiento visual** eleva la percepción de producto acabado sin desviar recursos a rediseño radical ni dependencias nuevas.

### Límites conscientes

- Sin responsive móvil, tema claro, animaciones ni atajos: acotado para entregar valor de layout y pulido en una iteración corta sobre el MVP.
- Sin cambio en nodos React Flow más allá de ajustes menores: el grafo sigue siendo herramienta de orientación, no foco de rediseño visual en v1.

## Preguntas abiertas

- Ninguna de negocio; alineación cerrada. Pendientes solo de definición técnica en paso TI (tests de `uiStore`, detalle de toggles en header).
