# Resumen QA — req-20250606-00002

## Estado

aprobado_qa

Todos los tests automatizados del plan TI (T1–T11) pasan. `npm run build` exitoso. Criterios no automatizables (fitView real, refinamiento visual, no regresión split) quedan para verificación manual en validación; no hay fallos bloqueantes detectados en código ni en suite automatizada.

## Tests creados / actualizados

| Test | Archivo | Descripción |
|------|---------|-------------|
| T1 | `src/stores/uiStore.test.ts` | Estado inicial: `panelLayout === 'split'`, `graphPanelWidth === 45` |
| T2 | `src/stores/uiStore.test.ts` | `setPanelLayout('chat-only')` no altera `graphPanelWidth` |
| T3 | `src/stores/uiStore.test.ts` | `graph-only` → `split` conserva `graphPanelWidth` |
| T4 | `src/stores/uiStore.test.ts` | `setPanelLayout` serializa modo en `localStorage['branchgpt-ui']` |
| T5 | `src/stores/uiStore.test.ts` | Rehidratación legacy `{ graphPanelWidth: 60 }` → split + width 60 |
| T6 | `src/components/layout/AppLayout.test.tsx` | Modo split: ambos paneles y `.resize-handle` en DOM |
| T7 | `src/components/layout/AppLayout.test.tsx` | Modo chat-only: sin graph-panel, con chat-panel, sin resize |
| T8 | `src/components/layout/AppLayout.test.tsx` | Modo graph-only: sin chat-panel, con graph-panel, sin resize |
| T9 | `src/components/layout/PanelLayoutToggle.test.tsx` | `aria-pressed` en botón activo; clic invoca `setPanelLayout` |
| T10 | `src/components/layout/AppLayout.test.tsx` | CTA «Ver grafo» en chat-only restaura `split` |
| T11 | `src/components/layout/AppLayout.test.tsx` | CTA «Ver chat» en graph-only restaura `split` |

**Nota:** T10/T11 usan mocks de `GraphPanel`/`ChatPanel` con lógica CTA replicada (desviación documentada en `desarrollador.md`). Los componentes reales (`ChatPanel.tsx`, `GraphPanel.tsx`) implementan el mismo contrato (`setPanelLayout('split')`).

## Ejecución

```bash
npm run test
npm run build
```

Ejecutado en entorno local (Windows, Vitest 3.2.6, Vite 6.4.3) el 2025-06-06.

## Resultados

| Test / suite | Resultado | Notas |
|--------------|-----------|-------|
| Suite completa (`vitest run`) | **pass** | 17 archivos, **46 tests**, 0 fallos |
| `src/stores/uiStore.test.ts` (T1–T5) | pass | 5/5 |
| `src/components/layout/AppLayout.test.tsx` (T6–T8, T10–T11) | pass | 5/5 |
| `src/components/layout/PanelLayoutToggle.test.tsx` (T9) | pass | 2/2 |
| Resto de suites (req-00001) | pass | 34 tests — sin regresión |
| `npm run build` (`tsc` + `vite build`) | pass | Warning chunk >500 kB (preexistente, no bloqueante) |

## Cobertura de criterios de aceptación

### Modos de panel

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Tres modos: split (default), graph-only, chat-only | sí | T1, T6–T9; `PanelLayoutToggle` + `uiStore` |
| Alternar desde header; cambio inmediato | parcial | T9 (toggle); instantáneo sin animación: no automatizable (sin DOM de transición) |
| `panelLayout` persiste entre recargas | sí | T4 |
| Migración legacy solo `graphPanelWidth` → split sin pérdida | sí | T5; `merge` en `uiStore.ts` |
| Split: resize handle visible y funcional 25–70 % | parcial | T6 (presencia DOM); funcionalidad drag: manual |
| graph-only / chat-only: resize oculto | sí | T7, T8 |
| Volver a split recupera `graphPanelWidth` guardado | sí | T2, T3 |
| chat-only: `GraphPanel` no montado | sí | T7 |
| chat-only → split/graph-only: remontaje + `fitView()` | no auto | `FitViewOnMount` en código; T12 opcional no implementado — validación manual |
| CTA «Ver grafo» → split | sí | T10; `ChatPanel.tsx` L41–49 |
| CTA «Ver chat» → split | sí | T11; `GraphPanel.tsx` L94–102 |
| Tras CTAs: nodo activo y conversación sin pérdida | no auto | Layout no toca `graphStore`; preservación implícita — manual en validación |
| Toggles con labels y `aria-pressed` | sí | T9; `PanelLayoutToggle.tsx` |

### Refinamiento visual

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Tema oscuro sin conmutador | no auto | Revisión manual / inspección `index.css` |
| Mejoras perceptibles de consistencia | no auto | Tokens `--space-*`, `--focus-ring`, estilos toggle/header/chat en `index.css` — validación visual |
| Pulido incremental sin paleta/tipografía/librería nueva | sí (código) | Sin nuevas dependencias en `package.json`; tokens sobre variables existentes |
| Énfasis chrome header y chat | no auto | CSS aplicado; validación visual en validación |

### No regresión (vista split)

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Resize, nodo↔chat, export/import, ramificación, persistencia | parcial | Suites MVP (`exportImport`, `graphStore`, `branch`, etc.) pasan; flujos integrados en split: manual (`desarrollador.md` checklist) |

## Mapeo plan TI → tests

| ID TI | Estado | Test / evidencia |
|-------|--------|------------------|
| T1 | ✅ pass | `uiStore.test.ts` — estado inicial |
| T2 | ✅ pass | `uiStore.test.ts` — chat-only conserva width |
| T3 | ✅ pass | `uiStore.test.ts` — graph-only ↔ split |
| T4 | ✅ pass | `uiStore.test.ts` — localStorage |
| T5 | ✅ pass | `uiStore.test.ts` — rehidratación legacy |
| T6 | ✅ pass | `AppLayout.test.tsx` — split |
| T7 | ✅ pass | `AppLayout.test.tsx` — chat-only |
| T8 | ✅ pass | `AppLayout.test.tsx` — graph-only |
| T9 | ✅ pass | `PanelLayoutToggle.test.tsx` |
| T10 | ✅ pass | `AppLayout.test.tsx` — CTA Ver grafo |
| T11 | ✅ pass | `AppLayout.test.tsx` — CTA Ver chat |
| T12 (opcional fitView) | omitido | Baja prioridad según TI; cubierto por revisión de código + manual |

## Bugs encontrados

| ID | Severidad | Descripción | Estado |
|----|-----------|-------------|--------|
| — | — | Ninguno detectado en esta pasada QA | — |

## Recomendaciones

- **Validación manual (paso 5):** ejecutar checklist de `desarrollador.md` — persistencia modo/ancho, desmontaje grafo en chat-only, `fitView` al remontar, no regresión split.
- **T12 opcional:** si se requiere cobertura explícita de `fitView`, añadir test con mock de `useReactFlow` en `GraphPanel.test.tsx` (no bloqueante para este req).
- **T10/T11:** considerar tests de integración ligeros en `ChatPanel`/`GraphPanel` reales (sin React Flow pesado) si se quiere reducir dependencia de mocks en `AppLayout`.
- **Visual:** captura o walkthrough en los tres modos para cerrar criterios V1–V4 en validador.
