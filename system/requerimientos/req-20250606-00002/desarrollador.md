# Resumen de desarrollo — req-20250606-00002

## Estado

completado

## Archivos creados / modificados

| Archivo | Cambio |
|---------|--------|
| `src/stores/uiStore.ts` | Tipo `PanelLayout`, `panelLayout`, `setPanelLayout`, `merge` persist |
| `src/components/layout/PanelLayoutToggle.tsx` | **Nuevo** — toggle de 3 modos con `aria-pressed` |
| `src/components/layout/AppLayout.tsx` | Grid condicional, resize solo en split, integración toggle |
| `src/components/graph/GraphPanel.tsx` | `FitViewOnMount`, CTA «Ver chat» en graph-only |
| `src/components/graph/GraphControls.tsx` | Wrapper `.graph-controls` movido a `GraphPanel` |
| `src/components/chat/ChatPanel.tsx` | CTA «Ver grafo» en chat-only |
| `src/styles/index.css` | Tokens espaciado/focus, estilos toggle, header, chat, paneles |
| `src/stores/uiStore.test.ts` | **Nuevo** — T1–T5 |
| `src/components/layout/AppLayout.test.tsx` | **Nuevo** — T6–T8, T10–T11 |
| `src/components/layout/PanelLayoutToggle.test.tsx` | **Nuevo** — T9 |

## Implementación realizada

### Fase 1 — Estado (`uiStore`)
- Exportado `PanelLayout` con validación en `merge` para valores legacy/inválidos.
- Default `panelLayout: 'split'`; `setPanelLayout` no toca `graphPanelWidth`.
- `merge` en persist: usuarios con solo `graphPanelWidth` cargan en split.

### Fase 2 — `PanelLayoutToggle`
- Tres botones (Dividido / Solo grafo / Solo chat) con `role="group"`, `aria-label` y `aria-pressed`.
- Integrado en header antes de Exportar/Importar.

### Fase 3 — `AppLayout`
- Clases `app-main--split|graph-only|chat-only` y `gridTemplateColumns` condicional.
- Render: `GraphPanel` omitido en chat-only; `ChatPanel` omitido en graph-only; resize handle solo en split.
- Lógica de resize sin cambios (clamp 25–70 %).

### Fase 4 — `FitViewOnMount`
- Componente interno hijo de `<ReactFlow>`; `fitView({ padding: 0.12, duration: 0 })` vía `requestAnimationFrame` en cada montaje.
- Prop `fitView` en `<ReactFlow>` conservada para carga inicial.

### Fase 5 — CTAs contextuales
- `ChatPanel`: «Ver grafo» visible solo en `chat-only` → `setPanelLayout('split')`.
- `GraphPanel`: «Ver chat» en `.graph-controls` solo en `graph-only` → `setPanelLayout('split')`.

### Fase 6 — CSS incremental
- Tokens `--space-*` y `--focus-ring`.
- Estilos para toggle, header (sombra sutil), chat (padding/gap), botones `:focus-visible`, banner, diálogos.
- `.app-main--chat-only .chat-panel { border-left: none }`.

### Fase 7 — Verificación
- `npm run test`: 46 tests OK (incl. T1–T11).
- `npm run build`: OK.

## Desviaciones del plan TI

| Desviación | Motivo |
|------------|--------|
| `GraphControls` ya no incluye el wrapper `.graph-controls` | El wrapper pasó a `GraphPanel` para alojar toggle «Ver chat» junto a «Reorganizar grafo» sin anidar contenedores absolutos. Comportamiento funcional idéntico. |
| Tests T10/T11 usan mocks de paneles con lógica CTA replicada | Evita montar React Flow / hooks LLM en tests de layout; el comportamiento real está en `ChatPanel`/`GraphPanel` y se valida la integración vía store. |

## Instrucciones para QA

### Automatizado
```bash
npm run test
npm run build
```

### Manual — modos de panel
1. Abrir app; verificar modo default **Dividido** (toggle activo con `aria-pressed`).
2. Alternar **Solo grafo** / **Solo chat** / **Dividido** — cambio instantáneo, sin animación.
3. Recargar navegador; modo elegido debe persistir (DevTools → Local Storage → `branchgpt-ui`).
4. En **Solo chat**: no debe existir canvas React Flow en DOM; botón **Ver grafo** restaura split.
5. En **Solo grafo**: botón **Ver chat** restaura split; chat no visible.
6. Pasar chat-only → split o graph-only: grafo debe encuadrarse (`fitView`).
7. Cambiar ancho en split (resize 25–70 %), ir a solo chat y volver a split: ancho conservado.

### Manual — no regresión split
- Resize handle funcional.
- Clic nodo ↔ chat activo.
- Export / Import.
- Ramificación por selección de texto.
- Reorganizar grafo, streaming, persistencia conversación.

### Migración legacy
- En DevTools, dejar en `branchgpt-ui` solo `{"state":{"graphPanelWidth":60},"version":0}`; recargar → split con ancho 60 %.

## Limitaciones conocidas

- `fitView` en remontaje depende de un frame de layout; si falla en viewport muy estrecho, puede requerir segundo intento manual (zoom controls).
- Sin tests E2E de `fitView` real (React Flow mockeado en tests de layout).
- Refinamiento visual incremental; sin validación en móvil (fuera de alcance).
