# Plan técnico — req-20250606-00002

## Resumen

Extensión de la capa de presentación del MVP (req-20250606-00001) sin tocar dominio ni persistencia de conversación. Se añade **`panelLayout`** al `uiStore` existente (Zustand + `localStorage`, clave `branchgpt-ui`) con tres modos (`split` | `graph-only` | `chat-only`), grid condicional en `AppLayout`, desmontaje selectivo de paneles y **`fitView()`** al re-mostrar el grafo tras `chat-only`. Controles de modo en el header (segmented toggle) y CTAs contextuales «Ver grafo» / «Ver chat» que restauran `split`. Refinamiento visual incremental vía tokens y reglas CSS en `index.css`. **Sin nuevas dependencias**, sin animaciones de transición ni atajos de teclado.

## Arquitectura / componentes

### Vista general (post-cambio)

```
┌──────────────────────────────────────────────────────────────────────┐
│  AppLayout                                                           │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ app-header: h1 | PanelLayoutToggle | Export | Import           │  │
│  └────────────────────────────────────────────────────────────────┘  │
│  ApiKeyBanner                                                        │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ app-main (grid condicional según panelLayout)                  │  │
│  │                                                                │  │
│  │  split:        [ GraphPanel | resize-handle | ChatPanel ]      │  │
│  │  graph-only:   [ GraphPanel (+ CTA «Ver chat») ]               │  │
│  │  chat-only:    [ ChatPanel (+ CTA «Ver grafo») ]  ← sin grafo  │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
         │                              │
         ▼                              ▼
   useUiStore                    useGraphStore (sin cambios)
   panelLayout                   nodos, activeNodeId, chat, etc.
   graphPanelWidth
```

### Flujo de datos (layout)

1. Usuario pulsa toggle en header o CTA contextual → `setPanelLayout(mode)`.
2. `AppLayout` lee `panelLayout` y `graphPanelWidth` de `useUiStore`.
3. **Render condicional:**
   - `split`: monta `GraphPanel` + `resize-handle` + `ChatPanel`; `gridTemplateColumns: ${graphPanelWidth}% 4px 1fr`.
   - `graph-only`: monta solo `GraphPanel`; `gridTemplateColumns: 1fr`; sin resize handle.
   - `chat-only`: monta solo `ChatPanel`; `gridTemplateColumns: 1fr`; **`GraphPanel` no montado**.
4. `zustand/persist` serializa `panelLayout` y `graphPanelWidth` en `localStorage` (`branchgpt-ui`).
5. Al remontar `GraphPanel` (salida de `chat-only`), componente interno ejecuta `fitView()` tras el layout del navegador (`requestAnimationFrame`).
6. `graphStore` no participa en el cambio de layout: nodo activo y conversación se preservan automáticamente.

### Módulos afectados

| Módulo | Cambio |
|--------|--------|
| `src/stores/uiStore.ts` | Tipo `PanelLayout`, campo `panelLayout`, `setPanelLayout`, migración persist |
| `src/components/layout/AppLayout.tsx` | Grid condicional, resize solo en split, integración toggles header |
| `src/components/layout/PanelLayoutToggle.tsx` | **Nuevo** — grupo de 3 botones con `aria-pressed` |
| `src/components/graph/GraphPanel.tsx` | `FitViewOnMount` interno; CTA «Ver chat» en graph-only |
| `src/components/chat/ChatPanel.tsx` | CTA «Ver grafo» en chat-only |
| `src/styles/index.css` | Tokens de espaciado/focus; estilos toggle, header, chat; ajustes menores grafo/diálogos |

### Componentes sin cambio funcional

`graphStore`, `selectors`, hooks LLM/persistencia, export/import, ramificación, `BranchNode`, `GraphControls` (salvo estilos heredados de CSS global).

## Stack y dependencias

| Tecnología | Uso |
|------------|-----|
| Vite + React 19 + TypeScript | Sin cambios |
| Zustand + `persist` middleware | Extensión `uiStore` |
| `@xyflow/react` | `useReactFlow().fitView()` al remontar grafo |
| Vitest + Testing Library | Tests `uiStore` y render condicional `AppLayout` |
| `index.css` (tokens existentes) | Refinamiento visual incremental |

**No se añaden** librerías UI, animaciones ni dependencias nuevas.

## Modelo de datos / estado

### Tipo nuevo (`src/stores/uiStore.ts`)

```typescript
export type PanelLayout = 'split' | 'graph-only' | 'chat-only';
```

### Estado extendido en `uiStore`

```typescript
interface UiState {
  graphPanelWidth: number;           // default 45, rango efectivo 25–70 en split
  panelLayout: PanelLayout;          // default 'split'
  setGraphPanelWidth: (width: number) => void;
  setPanelLayout: (layout: PanelLayout) => void;
}
```

### Reglas de negocio técnico

| Regla | Implementación |
|-------|----------------|
| L2 — persistir modo | `partialize` incluye `panelLayout` y `graphPanelWidth` |
| L3 — conservar ancho | `setPanelLayout` **no** modifica `graphPanelWidth`; resize solo llama `setGraphPanelWidth` en split |
| L4 — resize solo split | `resize-handle` renderizado únicamente si `panelLayout === 'split'` |
| L5 — desmontar grafo en chat-only | `{panelLayout !== 'chat-only' && <GraphPanel />}` |
| L5 — desmontar chat en graph-only | `{panelLayout !== 'graph-only' && <ChatPanel />}` (simetría; evita DOM oculto innecesario) |
| L7/L8 — CTAs → split | `onClick={() => setPanelLayout('split')}` |
| Migración transparente | Usuario con JSON persistido sin `panelLayout` → default `'split'` vía `merge` en persist |

### Migración persist (Zustand v5)

```typescript
persist(
  (set) => ({ /* ... */ }),
  {
    name: 'branchgpt-ui',
    merge: (persisted, current) => ({
      ...current,
      ...(persisted as Partial<UiState>),
      panelLayout:
        (persisted as Partial<UiState>)?.panelLayout ?? 'split',
      graphPanelWidth:
        (persisted as Partial<UiState>)?.graphPanelWidth ?? 45,
    }),
  },
)
```

Alternativa equivalente: función `migrate` con `version`. Elegir una; el criterio es que estado legacy `{ graphPanelWidth: 55 }` cargue como `{ graphPanelWidth: 55, panelLayout: 'split' }`.

### Clases CSS en `app-main`

| `panelLayout` | Clase sugerida | `gridTemplateColumns` |
|---------------|-----------------|------------------------|
| `split` | `app-main--split` | `${graphPanelWidth}% 4px 1fr` |
| `graph-only` | `app-main--graph-only` | `1fr` |
| `chat-only` | `app-main--chat-only` | `1fr` |

En `chat-only`, quitar `border-left` del chat (no hay panel izquierdo) vía `.app-main--chat-only .chat-panel { border-left: none; }`.

## Plan de implementación

### Fase 1 — Estado (`uiStore`)

1. Exportar tipo `PanelLayout`.
2. Añadir `panelLayout: 'split'` y `setPanelLayout: (layout) => set({ panelLayout: layout })`.
3. Configurar `merge` (o `migrate`) para usuarios con solo `graphPanelWidth` guardado.
4. Verificar manualmente en DevTools → Application → Local Storage que `branchgpt-ui` incluye `panelLayout` tras cambiar modo.

### Fase 2 — Controles de header (`PanelLayoutToggle`)

5. Crear `src/components/layout/PanelLayoutToggle.tsx`:
   - Tres `<button type="button">` en contenedor `.panel-layout-toggle` con `role="group"` y `aria-label="Modo de vista"`.
   - Labels: **«Dividido»**, **«Solo grafo»**, **«Solo chat»** (texto visible; sin iconos obligatorios en v1).
   - Cada botón: `aria-pressed={panelLayout === 'split'}` (etc.) según modo activo.
   - Clase activa `.is-active` o `btn-primary` vs `btn-secondary` para feedback visual.
   - `onClick` → `setPanelLayout(...)`.
6. Integrar en `AppLayout` dentro de `.header-actions`, **antes** de Export/Import (orden: toggle | Export | Import).

### Fase 3 — Layout condicional (`AppLayout`)

7. Suscribir `panelLayout` desde `useUiStore`.
8. Calcular `mainClassName` y `gridStyle` según modo (tabla anterior).
9. Render condicional:
   ```tsx
   {panelLayout !== 'chat-only' && <GraphPanel />}
   {panelLayout === 'split' && <div className="resize-handle" ... />}
   {panelLayout !== 'graph-only' && <ChatPanel />}
   ```
10. Mantener lógica de resize **idéntica** al MVP (clamp 25–70, listeners mousemove/mouseup); el handler solo existe si el handle está montado (solo split).
11. No envolver toda la app en `ReactFlowProvider`; el provider implícito de `<ReactFlow>` basta para hijos internos.

### Fase 4 — `fitView` al re-mostrar grafo (`GraphPanel`)

12. Añadir componente interno sin UI, p. ej. `FitViewOnMount`, **como hijo de `<ReactFlow>`**:
    ```tsx
    function FitViewOnMount() {
      const { fitView } = useReactFlow()
      useEffect(() => {
        const id = requestAnimationFrame(() => {
          fitView({ padding: 0.12, duration: 0 })
        })
        return () => cancelAnimationFrame(id)
      }, [fitView])
      return null
    }
    ```
13. Renderizar `<FitViewOnMount />` dentro de `<ReactFlow>`. Se ejecuta en cada montaje (transición `chat-only` → `split`/`graph-only`).
14. Conservar prop `fitView` en `<ReactFlow>` para carga inicial en split/graph-only.
15. **No** llamar `fitView` en cada cambio de `graphPanelWidth` (resize manual del usuario).

### Fase 5 — CTAs contextuales

16. **`ChatPanel`**: leer `panelLayout` de `useUiStore`; si `chat-only`, mostrar botón **«Ver grafo»** en `.chat-header` (junto a «Ver contexto»):
    - `className="btn btn-secondary btn-sm"`
    - `onClick={() => setPanelLayout('split')}`
    - `aria-label="Ver grafo y restaurar vista dividida"`
17. **`GraphPanel`**: si `graph-only`, mostrar **«Ver chat»** en zona de controles superiores (junto a `GraphControls` o en `.graph-controls`):
    - Misma convención de estilo y `setPanelLayout('split')`.
18. CTAs **ocultos** en modo `split` (el header ya expone los tres modos).

### Fase 6 — Refinamiento visual CSS (`index.css`)

Enfoque incremental sobre tokens existentes (`--bg`, `--surface`, `--primary`, etc.); **sin** nueva paleta ni tipografía.

19. **Tokens nuevos en `:root`:**
    - Espaciado: `--space-xs: 0.25rem`, `--space-sm: 0.5rem`, `--space-md: 0.75rem`, `--space-lg: 1.25rem`.
    - Focus: `--focus-ring: 0 0 0 2px var(--bg), 0 0 0 4px var(--primary)`.
20. **Header (énfasis chrome):**
    - Aumentar padding vertical ligero; `box-shadow: 0 1px 0 var(--border)` o sombra sutil.
    - `.panel-layout-toggle`: `display: flex`, `gap`, fondo `--surface-2`, `border-radius`, padding interno.
    - Botones toggle: tamaño uniforme; estado activo con borde/color `--primary`.
21. **Botones globales (`.btn`):**
    - Añadir `:focus-visible { outline: none; box-shadow: var(--focus-ring); }`.
    - Refinar hover de `.btn-secondary` para mayor contraste.
22. **Chat (énfasis relativo):**
    - `.chat-header`: padding `--space-md` `--space-lg`.
    - `.message-list`: gap y padding ligeramente mayores.
    - `.message-bubble`: padding unificado; mejorar legibilidad de `.message-content`.
    - `.message-input textarea`: `min-height` y padding consistentes con tokens.
23. **Paneles y grafo:**
    - `.graph-panel`, `.chat-panel`: consistencia de bordes.
    - `.branch-node`: alinear padding/border-radius a tokens (ajuste menor, sin rediseño).
24. **Banner y diálogos:**
    - `.api-key-banner`: padding con tokens; borde inferior sutil.
    - `.dialog`: padding y `.dialog-actions` gap uniformes.
25. Revisión visual manual en los tres modos + split con resize.

### Fase 7 — Verificación no regresión

26. Checklist manual en **`split`**: resize 25–70 %, clic nodo ↔ chat, export/import, ramificar por selección, streaming, reorganizar grafo.
27. `npm run build` y `npm run test` sin fallos.

## Tests planificados

| ID | Tipo | Archivo | Descripción | Criterio relacionado |
|----|------|---------|-------------|----------------------|
| T1 | unit | `src/stores/uiStore.test.ts` | Estado inicial: `panelLayout === 'split'`, `graphPanelWidth === 45` | CA modo default |
| T2 | unit | `src/stores/uiStore.test.ts` | `setPanelLayout('chat-only')` actualiza `panelLayout` sin alterar `graphPanelWidth` | L3, CA persistencia ancho |
| T3 | unit | `src/stores/uiStore.test.ts` | `setPanelLayout('graph-only')` y vuelta a `'split'` conserva `graphPanelWidth` previo | L3, CA recuperar ancho |
| T4 | unit | `src/stores/uiStore.test.ts` | Tras `setPanelLayout`, `localStorage['branchgpt-ui']` contiene el modo serializado | CA persistencia entre recargas |
| T5 | unit | `src/stores/uiStore.test.ts` | Rehidratación desde JSON legacy `{ state: { graphPanelWidth: 60 }, version: 0 }` → `panelLayout 'split'`, width 60 | CA migración transparente |
| T6 | component | `src/components/layout/AppLayout.test.tsx` | Mock `GraphPanel`/`ChatPanel` con `data-testid`; en `split` ambos presentes y `.resize-handle` en DOM | CA split + resize visible |
| T7 | component | `src/components/layout/AppLayout.test.tsx` | Con store en `chat-only`: `graph-panel` ausente, `chat-panel` presente, sin resize handle | CA desmontaje GraphPanel |
| T8 | component | `src/components/layout/AppLayout.test.tsx` | Con store en `graph-only`: `chat-panel` ausente, `graph-panel` presente, sin resize handle | CA solo grafo |
| T9 | component | `src/components/layout/PanelLayoutToggle.test.tsx` | Botón activo tiene `aria-pressed="true"`; clic invoca `setPanelLayout` | CA accesibilidad toggles |
| T10 | component | `src/components/layout/AppLayout.test.tsx` | CTA «Ver grafo» visible en chat-only; al clic, store pasa a `split` (mock o store real) | L7, CA CTA grafo |
| T11 | component | `src/components/layout/AppLayout.test.tsx` | CTA «Ver chat» visible en graph-only; al clic, store pasa a `split` | L8, CA CTA chat |

### Notas para implementación de tests

- **Reset store:** en `beforeEach`, `useUiStore.setState({ panelLayout: 'split', graphPanelWidth: 45 })` y `localStorage.clear()`.
- **Mocks:** `vi.mock('@/components/graph/GraphPanel', () => ({ GraphPanel: () => <div data-testid="graph-panel" /> }))` (análogo para `ChatPanel`).
- **GraphPanel / fitView:** no testear React Flow real en T6–T11; el montaje del mock basta. Test opcional T12 (baja prioridad): mock `useReactFlow` y verificar que `fitView` se llama al montar — solo si QA necesita cobertura explícita de L5.
- **graphStore:** mockear `useGraphStore` en tests de `AppLayout` para evitar dependencia de Dexie/hydration.

## Riesgos técnicos

| Riesgo | Mitigación |
|--------|------------|
| `fitView` antes de que el contenedor tenga dimensiones finales | `requestAnimationFrame` (o doble rAF si falla en CI); `duration: 0` |
| Estado persistido corrupto o `panelLayout` inválido | `merge` fuerza default `'split'` si valor no está en union type |
| Regresión resize / grid en split | Render condicional aislado; tests T6–T8; checklist manual Fase 7 |
| `useReactFlow` fuera de `<ReactFlow>` | `FitViewOnMount` solo como hijo de `<ReactFlow>` |
| Scope creep visual | Lista acotada de tokens/seletores en Fase 6; sin rediseño de nodos |
| Tests de `AppLayout` frágiles por React Flow | Mockear `GraphPanel`/`ChatPanel` como stubs ligeros |
| Pérdida orientación en chat-only | CTA «Ver grafo» + toggle header siempre visible (T10) |
| Usuario atrapado en graph-only | CTA «Ver chat» simétrico (T11) |

## Referencias

- `system/ti/base.md` — stack POC
- `system/requerimientos/req-20250606-00002/alineacion.md` — supuestos L1–L8, V1–V4
- `system/requerimientos/req-20250606-00002/spec.md` — criterios de aceptación
- `system/requerimientos/req-20250606-00002/negocio.md` — flujos UX y CTAs → split
- `system/requerimientos/req-20250606-00001/ti.md` — arquitectura base MVP
- Código actual: `src/stores/uiStore.ts`, `src/components/layout/AppLayout.tsx`, `src/components/graph/GraphPanel.tsx`, `src/styles/index.css`
- [React Flow — useReactFlow](https://reactflow.dev/api-reference/hooks/use-react-flow) — `fitView`
- [Zustand persist](https://zustand.docs.pmnd.rs/integrations/persisting-store-data) — `merge` / migración
