# Resumen QA — req-20250606-00001

## Estado

aprobado_qa

## Tests creados / actualizados

| Test | Archivo | Descripción |
|------|---------|-------------|
| T1 | `src/lib/graph/context.test.ts` | `getPathToRoot` orden root→hoja en DAG 3 niveles |
| T2 | `src/lib/graph/context.test.ts` | `buildLlmContext` ancestros + activo; truncado en branchPoint |
| T3 | `src/lib/graph/context.test.ts` | `buildLlmContext` excluye turnos del padre posteriores a bifurcación |
| T4 | `src/lib/graph/integrity.test.ts` | `canDeleteNode` false con hijos; true en hoja; false en raíz |
| T5 | `src/lib/graph/integrity.test.ts` | `canDeleteMessage` false en ancla; true en último no ancla |
| T6 | `src/lib/graph/branch.test.ts` | `createBranchNode` hijo con branchPoint y parentId correctos |
| T7 | `src/lib/graph/layout.test.ts` | `applyDagreLayout` posiciones distintas para todos los nodos |
| T8 | `src/lib/persistence/exportImport.test.ts` | `parseImportFile` round-trip schemaVersion y nodesById |
| T9 | `src/lib/llm/openai.test.ts` | `parseOpenAIStreamLine` deltas SSE y concatenación |
| T10 | `src/lib/selection/offsets.test.ts` | `selectionToOffsets` mapeo DOM→offsets en string conocido |
| T11 | `src/stores/graphStore.test.ts` | Store: append user+assistant; `isStreaming` toggles |
| T12 | `src/stores/graphStore.test.ts` | Store: bifurcar → `activeNodeId` y `draftInput` pre-rellenado |
| T13 | `src/components/chat/MessageBubble.test.tsx` | Render markdown: negrita y lista |
| T14 | `src/components/layout/ApiKeyBanner.test.tsx` | Banner visible según `isApiKeyConfigured` |
| T15 | `src/lib/persistence/repository.test.ts` | Dexie save+load restaura conversación idéntica |

**Infraestructura añadida:** `src/test/fixtures/graph.ts`, `fake-indexeddb` en setup, `src/test/setup.ts` actualizado.

## Ejecución

```bash
cd C:\Users\USUARIO\Desktop\WORKSPACE\___PERSONAL\BranchGPT
npm install
npm test
```

**Salida (2025-06-06):**

```
Test Files  11 passed (11)
     Tests  24 passed (24)
  Duration  21.83s
```

## Resultados

| Test / suite | Resultado | Notas |
|--------------|-----------|-------|
| T1 getPathToRoot | pass | 1 caso |
| T2 buildLlmContext truncado | pass | 1 caso |
| T3 buildLlmContext aislamiento padre | pass | 1 caso |
| T4 canDeleteNode | pass | 3 casos |
| T5 canDeleteMessage | pass | 2 casos |
| T6 createBranchNode | pass | 1 caso |
| T7 applyDagreLayout | pass | 1 caso |
| T8 exportImport | pass | 3 casos (incl. rechazo schema inválido) |
| T9 parseOpenAIStreamLine | pass | 2 casos |
| T10 selectionToOffsets | pass | 2 casos |
| T11 graphStore chat | pass | 1 caso |
| T12 graphStore branch | pass | 1 caso |
| T13 MessageBubble | pass | 1 caso |
| T14 ApiKeyBanner | pass | 2 casos |
| T15 Dexie repository | pass | 2 casos |

**Total:** 24 tests, 0 fallos.

## Cobertura de criterios de aceptación

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Enviar mensajes y streaming GPT-5.5 visible | parcial | T11 (store + `isStreaming`); streaming real requiere E2E/manual con API |
| Respuestas renderizadas en markdown | sí | T13 |
| Contexto LLM = camino raíz→activo | sí | T1, T2 |
| Sin system prompt configurable por rama | sí | T2 verifica system fijo prepended |
| Único grafo (cada nodo = rama) | no auto | UI React Flow; verificación manual |
| Clic en nodo activa chat de la rama | no auto | Integración React Flow; manual |
| Títulos IA (gpt-5.4-nano) | no auto | Requiere mock de `generateTitleCompletion`; trigger en `shouldGenerateTitle` no testeado |
| Layout dagre automático | parcial | T7 posiciones distintas; no verifica UI |
| Drag nodos y persistencia posiciones | no auto | Persistencia de `position` en store; manual F5 |
| Botón «Reorganizar grafo» | no auto | Acción `reorganizeGraph` en store sin test dedicado |
| Seleccionar texto y crear rama | sí | T6, T10, T12 |
| Rama hereda contexto hasta bifurcación + selección | sí | T2, T3 |
| Texto seleccionado pre-rellena input; envío manual | sí | T12 (`draftInput`; sin auto-envío) |
| Padre editable; hijos no ven turnos nuevos del padre | sí | T3 |
| Turnos lineales acumulan sin nuevos nodos | sí | T11 |
| Borrar ramas/turnos sin hijos | sí | T4, T5 |
| No borrar nodos/turnos con descendientes | sí | T4 |
| No editar mensajes ni anclas | parcial | T5 (borrado ancla); edición no expuesta en UI — sin test de edición |
| Persistencia local Dexie y restauración F5 | sí | T15 |
| Exportar JSON versionado sin API key | parcial | T8 parse/validación; descarga DOM no testeada |
| Importar JSON reemplaza conversación activa | parcial | T8 `parseImportFile`; flujo UI con confirmación manual |
| API key en `.env`; UI indica estado; no en localStorage | sí | T14; `uiStore` no persiste key (revisión código) |

## Bugs encontrados

| ID | Severidad | Descripción | Estado |
|----|-----------|-------------|--------|
| — | — | Sin bugs bloqueantes detectados en tests automatizados | — |

## Recomendaciones

- Añadir test de integración con mock de `@/lib/llm` para `useLlmChat` (streaming end-to-end en store).
- Test de `reorganizeGraph` y `shouldGenerateTitle` con LLM mockeado.
- E2E ligero (Playwright) para clic en nodo, drag y export/import UI.
- Test de `isApiKeyConfigured` con placeholder `your-key-here` en `.env`.
- Mantener `fake-indexeddb` en CI para T15.

**Listo para paso 5 (experto-validador).**
