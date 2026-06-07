# Resumen de desarrollo — req-20250606-00001

## Estado

completado

## Archivos creados / modificados

| Archivo | Cambio |
|---------|--------|
| `package.json` | Scaffold npm: Vite, React 19, TS, dependencias MVP |
| `vite.config.ts` | Alias `@/` → `src/` |
| `vitest.config.ts` | Vitest + jsdom + Testing Library setup |
| `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | Config TypeScript |
| `index.html` | Entry HTML |
| `.env.example` | Placeholders API key y modelos |
| `src/types/graph.ts` | Tipos GraphNode, Message, BranchPoint, ConversationState |
| `src/types/llm.ts` | Tipos LlmMessage, StreamCallbacks, ProviderConfig |
| `src/types/export.ts` | ExportPayload schema v1 |
| `src/stores/graphStore.ts` | Zustand: CRUD nodos/mensajes, ramificación, layout |
| `src/stores/uiStore.ts` | Preferencias UI (ancho panel) en localStorage |
| `src/stores/selectors.ts` | Transformación store → React Flow |
| `src/lib/graph/context.ts` | getPathToRoot, buildLlmContext |
| `src/lib/graph/branch.ts` | createBranchNode |
| `src/lib/graph/integrity.ts` | canDeleteNode, canDeleteMessage, isAnchorMessage |
| `src/lib/graph/layout.ts` | applyDagreLayout (TB) |
| `src/lib/llm/config.ts` | Env vars, isApiKeyConfigured |
| `src/lib/llm/openai.ts` | SSE streaming, generateTitleCompletion |
| `src/lib/llm/index.ts` | Facade LLM |
| `src/lib/persistence/db.ts` | Dexie schema v1 |
| `src/lib/persistence/repository.ts` | load/save conversación activa |
| `src/lib/persistence/exportImport.ts` | Export/import JSON versionado |
| `src/lib/selection/offsets.ts` | DOM selection → offsets en raw content |
| `src/hooks/usePersistence.ts` | Hydrate + save debounced 500ms |
| `src/hooks/useLlmChat.ts` | Envío + streaming + título IA |
| `src/hooks/useTextSelection.ts` | Estado selección para ramificar |
| `src/hooks/useActiveNode.ts` | Selector nodo activo |
| `src/components/layout/AppLayout.tsx` | Split pane, export/import, resize |
| `src/components/layout/ApiKeyBanner.tsx` | Banner key configurada/no |
| `src/components/graph/GraphPanel.tsx` | React Flow + navegación + drag |
| `src/components/graph/BranchNode.tsx` | Nodo custom con título |
| `src/components/graph/GraphControls.tsx` | Botón Reorganizar grafo |
| `src/components/chat/ChatPanel.tsx` | Orquestación chat + ramificación |
| `src/components/chat/MessageList.tsx` | Lista mensajes con borrado |
| `src/components/chat/MessageBubble.tsx` | Markdown + selección + anclas |
| `src/components/chat/MessageInput.tsx` | Input con draft pre-rellenado |
| `src/components/chat/BranchToolbar.tsx` | Botón Crear rama |
| `src/components/common/MarkdownRenderer.tsx` | react-markdown + remark-gfm |
| `src/components/common/ConfirmDialog.tsx` | Confirmación import |
| `src/styles/index.css` | Tema oscuro, layout split |
| `src/test/setup.ts` | Setup Vitest |
| `src/App.tsx`, `src/main.tsx` | Entry + gate de hidratación |

## Implementación realizada

### Fase 0 — Scaffold
- Proyecto Vite + React + TypeScript en raíz del repo (directorio no vacío; scaffold manual).
- Dependencias: `@xyflow/react`, `zustand`, `dexie`, `@dagrejs/dagre`, `react-markdown`, `remark-gfm`.
- Dev: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
- `.env.example` con `VITE_OPENAI_API_KEY`, modelos y `VITE_OPENAI_REASONING_EFFORT`.

### Fase 1–2 — Store y persistencia
- `graphStore` con todas las acciones del plan TI.
- Dexie tabla `conversations` con clave `active`.
- `usePersistence`: carga al mount, guardado debounced tras mutaciones.

### Fase 3 — Chat y LLM
- OpenAI Chat Completions con streaming SSE (`parseOpenAIStreamLine` aislado).
- `reasoning_effort` incluido para modelos gpt-5.
- `buildLlmContext`: camino root→activo, truncado en branchPoint.
- Markdown en burbujas; banner API key.

### Fase 4 — Grafo
- React Flow con nodos custom, clic activa rama, resaltado visual.
- Layout dagre top-to-bottom; drag persiste `position`; botón «Reorganizar grafo».

### Fase 5 — Ramificación
- Selección de texto → offsets sobre `content` raw.
- «Crear rama» pre-rellena `draftInput`; envío manual (S1/D-TI-07).
- Mensajes ancla no seleccionables para ramificar.

### Fase 6 — Títulos IA
- `generateTitleCompletion` con gpt-5.4-nano.
- Disparo tras primera respuesta assistant completa por nodo (`shouldGenerateTitle`).

### Fase 7 — Borrado
- `canDeleteNode` / `canDeleteMessage` según D-TI-08.
- UI: borrar rama activa (hojas), borrar último turno, badge ancla.

### Fase 8 — Export/import
- JSON `schemaVersion: 1` sin secretos.
- Import con diálogo de confirmación.

### Fase 9 — Pulido
- Cursor streaming, errores en burbuja assistant, gate de carga, labels aria en input.
- **Build producción:** `npm run build` exitoso.

## Desviaciones del plan TI

| Desviación | Motivo |
|------------|--------|
| Scaffold manual (no `create-vite`) | Directorio con `system/` y `.git` impidió `create-vite` interactivo |
| `generateTitle` en `openai.ts` (no archivo separado) | Misma responsabilidad; evita archivo de una función |
| Layout dagre dirección `TB` (top-to-bottom) | Elegido y documentado en `layout.ts` |
| Borrar rama vía botón en GraphPanel (no menú contextual) | MVP más simple; misma regla de integridad |

## Instrucciones para QA

### Setup
```bash
cp .env.example .env
# Editar .env con VITE_OPENAI_API_KEY real
npm install
npm run dev
```

### Pruebas manuales sugeridas
1. **API key:** Sin `.env` → banner amarillo; con key → banner verde.
2. **Chat:** Enviar mensaje en raíz → streaming visible → markdown (probar `**negrita**`, lista).
3. **Persistencia:** Recargar F5 → grafo y mensajes restaurados.
4. **Ramificación:** Seleccionar texto en respuesta → «Crear rama» → input pre-rellenado → editar y enviar manualmente.
5. **Contexto aislado:** En padre añadir turno tras bifurcar → hijo no debe incluirlo (verificar con pregunta de seguimiento).
6. **Navegación:** Clic en nodos cambia chat activo.
7. **Títulos:** Tras primer intercambio en rama → título IA en nodo (requiere API).
8. **Layout:** Arrastrar nodo → F5 → posición persistida; «Reorganizar grafo» recalcula dagre.
9. **Borrado:** Borrar hoja OK; nodo con hijos bloqueado; mensaje ancla sin borrar.
10. **Export/import:** Exportar JSON → limpiar/recargar → importar → estado idéntico.

### Tests automatizados (paso QA)
```bash
npm test
```
Tests planificados T1–T15 en `ti.md`; infraestructura Vitest lista (`src/test/setup.ts`).

### Mock LLM
Para tests sin API: mockear `@/lib/llm` (`chatCompletionStream`, `generateTitleCompletion`).

## Limitaciones conocidas

- API key embebida en bundle Vite (aceptado POC local); no usar en producción pública.
- Mapeo selección→offsets puede fallar con markdown complejo; fallback busca substring en raw content.
- `reasoning_effort` puede fallar si el modelo no lo soporta (error mostrado en burbuja).
- Un solo grafo por instancia (S4); sin undo/redo.
- Título raíz permanece «Raíz» hasta primer intercambio (no se regenera en cada turno).
- Chunk JS >500 kB (warning Vite); aceptable para MVP local.
