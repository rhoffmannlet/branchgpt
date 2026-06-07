# Plan técnico — req-20250606-00001

## Resumen

BranchGPT se implementa como **SPA frontend local** (Vite + React + TypeScript) sin backend. La **fuente de verdad** es un store Zustand que modela un DAG de nodos conversacionales; React Flow es una **vista derivada** del grafo. La persistencia primaria va a **IndexedDB vía Dexie**; localStorage solo para preferencias UI. La integración LLM usa **OpenAI Chat Completions** con abstracción en `lib/llm` (gpt-5.5 streaming + gpt-5.4-nano para títulos). El mayor desafío técnico es la **ramificación por selección de texto** con offsets estables sobre contenido markdown y las **reglas de integridad** del árbol al borrar nodos/mensajes.

## Arquitectura / componentes

### Vista general

```
┌─────────────────────────────────────────────────────────────┐
│                        AppLayout                            │
│  ┌──────────────────────┐  ┌──────────────────────────────┐ │
│  │     GraphPanel       │  │         ChatPanel            │ │
│  │  (React Flow)        │  │  MessageList + MessageInput  │ │
│  │  BranchNode (custom) │  │  TextSelection → BranchAction│ │
│  └──────────┬───────────┘  └──────────────┬───────────────┘ │
│             │         useGraphStore        │                 │
│             └──────────────┬───────────────┘                 │
│                            ▼                                 │
│              lib/graph (contexto, integridad, layout)        │
│              lib/llm (OpenAI, streaming)                     │
│              lib/persistence (Dexie, export/import)          │
└─────────────────────────────────────────────────────────────┘
```

### Flujo de datos

1. **Acciones de usuario** (enviar mensaje, ramificar, borrar, navegar) → mutan `useGraphStore`.
2. **Store** persiste en Dexie de forma debounced tras cada mutación relevante.
3. **Selectors** derivan: nodos/edges de React Flow, contexto LLM del nodo activo, flags de editabilidad/borrado.
4. **LLM** recibe mensajes reconstruidos por `buildLlmContext(nodeId)`; streaming actualiza el último mensaje `assistant` en el store.
5. **Layout**: dagre calcula posiciones iniciales; drag manual actualiza `node.position` en store; «Reorganizar grafo» recalcula dagre y sobrescribe posiciones.

### Estructura de carpetas propuesta

```
BranchGPT/
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── vitest.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── vite-env.d.ts
    ├── types/
    │   ├── graph.ts          # Node, Message, BranchPoint, ConversationSnapshot
    │   ├── llm.ts            # LlmMessage, StreamCallbacks, ProviderConfig
    │   └── export.ts         # ExportPayload, schemaVersion
    ├── stores/
    │   ├── graphStore.ts     # Zustand: nodos, activeNodeId, acciones CRUD
    │   ├── uiStore.ts        # panel sizes, preferencias ligeras → localStorage
    │   └── selectors.ts      # toReactFlowNodes/Edges, canDelete*, isAnchor
    ├── lib/
    │   ├── graph/
    │   │   ├── context.ts    # buildLlmContext, getPathToRoot
    │   │   ├── branch.ts     # createBranchFromSelection
    │   │   ├── integrity.ts  # canDeleteNode, canDeleteMessage, getChildren
    │   │   └── layout.ts     # applyDagreLayout, mergeManualPositions
    │   ├── llm/
    │   │   ├── index.ts      # facade: chatStream, generateTitle
    │   │   ├── openai.ts     # fetch Chat Completions SSE
    │   │   └── config.ts     # lee import.meta.env
    │   ├── persistence/
    │   │   ├── db.ts         # Dexie schema + singleton
    │   │   ├── repository.ts # load/save conversation
    │   │   └── exportImport.ts
    │   └── selection/
    │       └── offsets.ts    # DOM selection → offsets en raw content
    ├── components/
    │   ├── layout/
    │   │   ├── AppLayout.tsx
    │   │   └── ApiKeyBanner.tsx
    │   ├── graph/
    │   │   ├── GraphPanel.tsx
    │   │   ├── BranchNode.tsx
    │   │   └── GraphControls.tsx   # Reorganizar grafo
    │   ├── chat/
    │   │   ├── ChatPanel.tsx
    │   │   ├── MessageList.tsx
    │   │   ├── MessageBubble.tsx   # markdown + selección
    │   │   ├── MessageInput.tsx
    │   │   └── BranchToolbar.tsx   # «Crear rama» tras selección
    │   └── common/
    │       ├── MarkdownRenderer.tsx
    │       └── ConfirmDialog.tsx
    ├── hooks/
    │   ├── useActiveNode.ts
    │   ├── useLlmChat.ts       # envío + streaming
    │   ├── useTextSelection.ts
    │   └── usePersistence.ts   # hydrate on mount, debounced save
    └── styles/
        └── index.css
```

### Componentes clave

| Módulo | Responsabilidad |
|--------|-----------------|
| `graphStore` | Mapa `nodesById`, `rootId`, `activeNodeId`; CRUD nodos/mensajes; bifurcación |
| `selectors` | Transformación store → React Flow; reglas D-TI-08 (anclas) |
| `lib/graph/context` | Camino raíz→nodo: mensajes de ancestros + mensajes del nodo hasta branchPoint |
| `lib/graph/branch` | Crear hijo con `branchPoint` (messageId, startOffset, endOffset, selectedText) |
| `lib/llm` | Abstracción provider; implementación OpenAI con `stream: true` |
| `lib/persistence` | Dexie tabla `conversations`; export/import JSON `schemaVersion: 1` |
| `GraphPanel` | `@xyflow/react`, nodos custom, onNodeClick → setActiveNode |
| `MessageBubble` | `react-markdown`; captura selección; marca mensajes ancla como no seleccionables para edición |

## Stack y dependencias

| Tecnología | Uso |
|------------|-----|
| Vite | Build y dev server |
| React 18 + TypeScript | UI |
| `@xyflow/react` | Grafo interactivo |
| Zustand | Estado global (fuente de verdad) |
| Dexie | IndexedDB — persistencia del grafo |
| dagre + `@dagrejs/dagre` | Layout automático del grafo |
| `react-markdown` + `remark-gfm` | Renderizado markdown en mensajes |
| Vitest + Testing Library | Tests unitarios e integración ligera |
| OpenAI Chat Completions API | gpt-5.5 (chat), gpt-5.4-nano (títulos) |

### Variables de entorno

| Variable | Obligatoria | Default | Uso |
|----------|-------------|---------|-----|
| `VITE_OPENAI_API_KEY` | Sí (para chat) | — | Bearer token OpenAI |
| `VITE_OPENAI_MODEL` | No | `gpt-5.5` | Modelo principal |
| `VITE_OPENAI_TITLE_MODEL` | No | `gpt-5.4-nano` | Modelo títulos |
| `VITE_OPENAI_REASONING_EFFORT` | No | `medium` | Parámetro gpt-5.5 |

## Modelo de datos / estado

### Tipos TypeScript (`src/types/graph.ts`)

```typescript
type MessageRole = 'user' | 'assistant' | 'system';

interface Message {
  id: string;
  role: MessageRole;
  content: string;        // texto plano/markdown fuente (sin renderizar)
  createdAt: number;
}

interface BranchPoint {
  messageId: string;      // mensaje del nodo padre donde se bifurca
  startOffset: number;    // offset UTF-16 en content del mensaje
  endOffset: number;
  selectedText: string;   // redundante para UI y validación
}

interface GraphNode {
  id: string;
  parentId: string | null;  // null solo en raíz
  messages: Message[];
  branchPoint?: BranchPoint; // presente en nodos hijos (no en raíz)
  title?: string;
  position?: { x: number; y: number };
}

interface ConversationState {
  schemaVersion: 1;
  rootId: string;
  nodesById: Record<string, GraphNode>;
  activeNodeId: string;
  updatedAt: number;
}
```

### Store Zustand (`graphStore`)

Estado:

- `nodesById: Record<string, GraphNode>`
- `rootId: string`
- `activeNodeId: string`
- `draftInput: string` — texto del input del chat (pre-relleno al ramificar)
- `isStreaming: boolean`
- `pendingBranchParentId: string | null` — nodo recién creado pendiente de primer envío

Acciones principales:

- `initConversation()` — crea raíz vacía si no hay persistencia
- `setActiveNode(id)`
- `appendMessage(nodeId, role, content)` / `updateStreamingMessage(nodeId, delta)`
- `createBranch(parentId, branchPoint)` → nuevo nodo hijo + `setActiveNode` + `draftInput = selectedText`
- `deleteNode(id)` — solo si `canDeleteNode`
- `deleteMessage(nodeId, messageId)` — solo si `canDeleteMessage` y no es ancla
- `updateNodePosition(id, position)`
- `reorganizeGraph()` — dagre sobre todos los nodos
- `setNodeTitle(id, title)`
- `hydrate(state)` / `replaceConversation(state)` — carga Dexie o import

### Reconstrucción de contexto LLM (`buildLlmContext`)

Para el nodo activo `N`:

1. Obtener camino `root → … → parent(N) → N` vía `parentId`.
2. Por cada ancestro `A`: incluir **todos** los `messages` de `A`.
3. En el nodo hijo `N` con `branchPoint`: incluir mensajes del padre **hasta** `messageId` inclusive, truncando ese mensaje en `endOffset` si aplica (el texto seleccionado queda implícito en el primer `user` del hijo).
4. Añadir todos los `messages` propios de `N`.
5. Opcional: un único mensaje `system` mínimo fijo (ej. «You are a helpful assistant.») prepended; **no configurable por rama**.

### Persistencia Dexie

```typescript
// db.ts
class BranchGPTDatabase extends Dexie {
  conversations!: Table<{ id: 'active'; payload: ConversationState }>;
  constructor() {
    super('branchgpt');
    this.version(1).stores({ conversations: 'id' });
  }
}
```

- Clave fija `id: 'active'` (un solo grafo — S4).
- Guardado debounced (~500 ms) tras mutaciones.
- `localStorage` (`uiStore`): ancho de paneles, última preferencia de layout; **nunca** API key.

### Export / import JSON

```typescript
interface ExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  conversation: ConversationState;
}
```

- Export: serializar `ConversationState` sin secretos.
- Import: validar `schemaVersion === 1`, reemplazar store + persistir; confirmación UI antes de sobrescribir.

### Integridad (D-TI-08, S7)

| Regla | Implementación |
|-------|----------------|
| No borrar nodo con hijos | `getChildren(parentId).length > 0` → bloquear |
| No borrar mensaje ancla | `isAnchorMessage(nodeId, messageId)` si ∃ hijo con `branchPoint.messageId === messageId` |
| No editar contenido de mensajes | Solo append de nuevos turnos; sin UI de edición |
| Snapshot al bifurcar | Hijo no observa mensajes nuevos del padre; contexto calculado solo con estado actual del padre **al momento de incluir en buildLlmContext** — los hijos ya creados no se re-sincronizan |

### Trigger de título (S5 — decisión implementación)

1. **Al crear rama:** título provisional `"Nueva rama"` hasta que haya contenido.
2. **Tras primera respuesta `assistant` completa** en un nodo (incluye raíz): llamar `generateTitle` con últimos 2–4 mensajes del nodo; actualizar `node.title`.
3. No regenerar título en cada turno (evitar coste/latencia).

### Selección de texto y offsets

- Almacenar offsets sobre **`message.content` raw** (string fuente), no sobre HTML renderizado.
- `useTextSelection` + `offsets.ts`: mapear `window.getSelection()` al texto del bubble vía data-attribute con `messageId` y walker de texto.
- Si el mapeo falla (selección vacía o cross-bubble): deshabilitar botón «Crear rama».
- El `selectedText` se guarda en `BranchPoint` para validación y pre-relleno.

## Plan de implementación

### Fase 0 — Scaffold y configuración

1. Crear proyecto Vite: `npm create vite@latest . -- --template react-ts` (o subcarpeta si se prefiere; el repo actual solo tiene `system/`).
2. Instalar dependencias: `@xyflow/react`, `zustand`, `dexie`, `dagre`, `@types/dagre`, `react-markdown`, `remark-gfm`.
3. Instalar dev: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
4. Crear `.env.example` con placeholders; documentar en README mínimo (solo si desarrollador lo necesita).
5. Configurar `vite.config.ts` (alias `@/` → `src/`) y `vitest.config.ts`.
6. CSS base: layout split pane (grafo | chat), tema neutro.

### Fase 1 — Tipos, store y grafo vacío

7. Definir tipos en `src/types/`.
8. Implementar `graphStore` con `initConversation`, `setActiveNode`, estructura raíz.
9. Implementar `selectors.toReactFlowNodes/Edges`.
10. `GraphPanel` + `BranchNode` (muestra `title` o «Raíz» / «Nueva rama»).
11. `ChatPanel` esqueleto con `MessageList` vacío y `MessageInput`.
12. `AppLayout` con navegación básica entre vistas.

### Fase 2 — Persistencia

13. Dexie `db.ts` + `repository.ts` (load/save `active`).
14. Hook `usePersistence`: hydrate al mount, subscribe debounced al store.
15. Verificar restauración tras F5.

### Fase 3 — Chat y LLM

16. `lib/llm/config.ts`: leer `import.meta.env`, helper `isApiKeyConfigured`.
17. `lib/llm/openai.ts`: `chatCompletionStream(messages, { onDelta, onDone, onError })` con SSE parser.
18. Incluir `reasoning_effort` desde env en body de gpt-5.5.
19. `lib/graph/context.ts`: `buildLlmContext`.
20. `useLlmChat`: enviar → append user → append assistant vacío → stream deltas → finalize.
21. `MarkdownRenderer` + `MessageBubble` para rol user/assistant.
22. `ApiKeyBanner` si no hay key.

### Fase 4 — Navegación y layout del grafo

23. `onNodeClick` → `setActiveNode`; resaltar nodo activo en React Flow.
24. `lib/graph/layout.ts`: dagre top-to-bottom o left-to-right (elegir uno, documentar en código).
25. Posiciones iniciales al crear nodo; persistir `position` en drag (`onNodeDragStop`).
26. `GraphControls`: botón «Reorganizar grafo» → `reorganizeGraph()`.

### Fase 5 — Ramificación por selección

27. `useTextSelection` en `MessageList`: exponer `{ messageId, selectedText, startOffset, endOffset } | null`.
28. `BranchToolbar`: botón «Crear rama» visible con selección válida.
29. `lib/graph/branch.ts`: `createBranchFromSelection` — nuevo UUID, `parentId`, `branchPoint`, activar hijo.
30. Pre-rellenar `draftInput` con `selectedText`; foco en input; **no** auto-enviar (D-TI-07).
31. Validar que selección funciona en mensajes user y assistant.

### Fase 6 — Títulos IA

32. `lib/llm/generateTitle.ts`: prompt corto a gpt-5.4-nano (sin streaming).
33. Disparar tras primera respuesta assistant completa por nodo (flag `titleGenerated` opcional en memoria de sesión o inferir `!title || title === 'Nueva rama'`).

### Fase 7 — Borrado e integridad

34. `lib/graph/integrity.ts`: `canDeleteNode`, `canDeleteMessage`, `getChildNodes`.
35. UI: menú contextual o botón borrar nodo (solo hojas); borrar último turno si permitido.
36. Deshabilitar/ocultar acciones en mensajes ancla.

### Fase 8 — Export / import

37. `exportImport.ts`: `exportConversation()` → descarga JSON; `importConversation(file)` → validar schema → `replaceConversation`.
38. Botones en header o menú «Exportar» / «Importar» con diálogo de confirmación en import.

### Fase 9 — Pulido MVP

39. Estados de carga/error en streaming (mensaje de error en bubble o toast).
40. Indicador visual de streaming (cursor parpadeante o «…»).
41. Revisión de accesibilidad mínima (focus, labels en inputs).
42. Pasar linter y build de producción.

## Tests planificados

| ID | Tipo | Descripción | Criterio relacionado |
|----|------|-------------|----------------------|
| T1 | unit | `getPathToRoot` devuelve orden correcto root→hoja en DAG de 3 niveles | Contexto LLM |
| T2 | unit | `buildLlmContext` incluye mensajes de ancestros + nodo activo; trunca en branchPoint | Contexto LLM |
| T3 | unit | `buildLlmContext` no incluye turnos del padre posteriores a bifurcación en hijo ya creado | Ramificación / S3 |
| T4 | unit | `canDeleteNode` retorna false si el nodo tiene hijos; true si es hoja | Borrado |
| T5 | unit | `canDeleteMessage` retorna false si el mensaje es ancla de algún hijo | Anclas D-TI-08 |
| T6 | unit | `createBranchFromSelection` crea hijo con branchPoint y parentId correctos | Ramificación |
| T7 | unit | `applyDagreLayout` asigna posiciones distintas a todos los nodos | Layout grafo |
| T8 | unit | `exportImport` round-trip preserva nodesById y schemaVersion | Export/import |
| T9 | unit | `parseOpenAIStream` (o mock) concatena deltas SSE correctamente | Streaming |
| T10 | unit | `selectionToOffsets` mapea texto seleccionado a offsets en string conocido | Ramificación |
| T11 | integration | Store: enviar mensaje → append user + assistant; isStreaming toggles | Chat y LLM |
| T12 | integration | Store: bifurcar → activeNodeId cambia; draftInput pre-rellenado | Ramificación |
| T13 | component | `MessageBubble` renderiza markdown básico (negrita, lista) | Markdown |
| T14 | component | `ApiKeyBanner` visible cuando `!isApiKeyConfigured` | API key |
| T15 | integration | Dexie repository: save + load restaura conversación idéntica | Persistencia |

**Nota para QA:** T9 puede usar fixtures SSE grabados sin llamar API real. Tests T11+ que requieran LLM deben mockear `lib/llm`.

## Riesgos técnicos

| Riesgo | Mitigación |
|--------|------------|
| Offsets de selección incorrectos sobre markdown renderizado | Offsets siempre sobre `content` raw; utilidad de mapeo DOM→raw con tests (T10); fallback: deshabilitar ramificar si mapeo falla |
| Inconsistencia de contexto tras editar padre | Hijo usa snapshot implícito: `buildLlmContext` lee estado actual del padre solo para ancestros en camino; hijos no se actualizan al cambiar padre (S3) — test T3 |
| SSE parsing frágil entre versiones de API | Parser aislado en `openai.ts`; tests con fixtures; abstracción `lib/llm` facilita cambio de API |
| `reasoning_effort` no soportado en todos los modelos | Leer de env; si API error, documentar en UI y permitir omitir parámetro |
| Layout dagre con muchos nodos | MVP acotado a uso personal; debounce reorganizar; posiciones manuales persistidas |
| Pérdida de datos en import | Diálogo confirmación; opcional export automático antes de import (nice-to-have, no bloqueante) |
| API key expuesta en bundle Vite | Aceptado para POC local; banner advierte; no persistir en localStorage |
| Coste/latencia de títulos nano | Una llamada por nodo tras primer intercambio; modelo nano; título provisional mientras tanto |

## Referencias

- `system/ti/base.md` — stack y arquitectura base del POC
- `system/requerimientos/req-20250606-00001/alineacion.md` — decisiones D-TI-01…08 y supuestos S1–S7
- `system/requerimientos/req-20250606-00001/spec.md` — criterios de aceptación (22 ítems)
- `system/requerimientos/req-20250606-00001/negocio.md` — flujos UX y decisiones de dominio
- [React Flow docs](https://reactflow.dev/) — `@xyflow/react`
- [Zustand](https://zustand.docs.pmnd.rs/)
- [Dexie.js](https://dexie.org/)
- [OpenAI Chat Completions](https://platform.openai.com/docs/api-reference/chat) — streaming SSE
- [dagre](https://github.com/dagrejs/dagre) — layout de grafos
