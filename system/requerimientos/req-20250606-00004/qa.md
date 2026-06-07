# Resumen QA — req-20250606-00004

## Estado

aprobado_qa

## Tests creados / actualizados

| Test | Archivo | Descripción |
|------|---------|-------------|
| T1–T10 | `src/lib/images/imageGenRequest.test.ts` | Serialización prompt, refs, routing, truncado, cap 16 |
| T11–T15 | `src/lib/images/openaiImages.test.ts` | Cliente API generations/edits, b64_json, errores, GIF→PNG |
| T16–T18 | `src/stores/graphStore.test.ts` | `chatMode`, assistant `images`, `updateMessage` |
| T19–T21 | `src/lib/graph/context.test.ts` | `buildLlmContext` multimodal assistant + ramificación |
| dataUrl | `src/lib/images/dataUrl.test.ts` | `b64JsonToDataUrl`, `dataUrlToBlob`, URL inválida (fase 1 TI) |
| T22–T24 | `src/hooks/useImageGen.test.ts` | Orquestación éxito/error, guardas `isStreaming` y sin API key |
| T25–T27 | `src/components/chat/MessageInput.test.tsx` | Selector modo, placeholder, envío solo texto, regresión chat |
| T28–T29 | `src/components/chat/MessageBubble.test.tsx` | Miniaturas y lightbox en mensajes assistant |
| T30 | `src/lib/persistence/exportImport.test.ts` | Export/import preserva `images` assistant |
| T31 | `src/lib/persistence/repository.test.ts` | Roundtrip Dexie con assistant `images` |
| T32 | `src/hooks/useLlmChat.test.ts` | **Añadido QA** — chat no invoca `openaiImages` |
| T24 (API key) | `src/hooks/useImageGen.test.ts` | **Completado QA** — no envía sin API key configurada |

## Ejecución

```bash
npm test
```

## Resultados

| Test / suite | Resultado | Notas |
|--------------|-----------|-------|
| Suite completa (27 archivos, 111 tests) | pass | Vitest 3.2.6, ~3.4s |
| `imageGenRequest.test.ts` (T1–T10) | pass | 11 tests |
| `openaiImages.test.ts` (T11–T15) | pass | 5 tests |
| `graphStore.test.ts` (T16–T18) | pass | 9 tests (incl. regresión req-00003) |
| `context.test.ts` (T19–T21) | pass | 12 tests total |
| `useImageGen.test.ts` (T22–T24) | pass | 4 tests |
| `MessageInput.test.tsx` (T25–T27) | pass | 4 tests |
| `MessageBubble.test.tsx` (T28–T29) | pass | 4 tests |
| `exportImport.test.ts` (T30) | pass | 5 tests |
| `repository.test.ts` (T31) | pass | 3 tests |
| `useLlmChat.test.ts` (T32) | pass | 2 tests |
| Regresión req-00003 (adjuntos, tokens, branch) | pass | Sin fallos en suites existentes |

## Cobertura plan TI (T1–T34)

| ID | Estado | Evidencia |
|----|--------|-----------|
| T1–T10 | Automatizado ✓ | `imageGenRequest.test.ts` |
| T11–T15 | Automatizado ✓ | `openaiImages.test.ts` |
| T16–T18 | Automatizado ✓ | `graphStore.test.ts` |
| T19–T21 | Automatizado ✓ | `context.test.ts` |
| T22–T24 | Automatizado ✓ | `useImageGen.test.ts` (T24 cubre `isStreaming` y API key) |
| T25–T27 | Automatizado ✓ | `MessageInput.test.tsx` |
| T28–T29 | Automatizado ✓ | `MessageBubble.test.tsx` |
| T30–T31 | Automatizado ✓ | `exportImport.test.ts`, `repository.test.ts` |
| T32 | Automatizado ✓ | `useLlmChat.test.ts` (añadido en paso QA) |
| T33 | Manual | Mezcla turnos chat + imagen; modo persiste en sesión — no automatizable sin E2E |
| T34 | Manual | Ramificar desde texto en mensaje assistant con imagen — parcialmente cubierto por T21 (display path); flujo UI completo requiere manual |

## Cobertura de criterios de aceptación

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Alternar Chat / Crear imagen; modo obvio y persistente | sí (auto + manual) | T16, T25; T33 manual para mezcla en mismo nodo |
| Crear imagen → 1 imagen + texto assistant | sí | T22, T28 |
| Miniatura + lightbox (misma UX user) | sí | T28, T29 |
| Historial de rama influye en generación | sí | T1–T4, T7, T22 |
| Adjuntos req-00003; iteración C7 sin adjunto | sí | T2, T6, T7, T26 |
| Modo Chat: imágenes assistant en contexto multimodal | sí | T19, T20 |
| Persistencia Dexie + export/import | sí | T30, T31; recarga navegador no automatizada |
| Ramificación coherente con imágenes assistant | parcial auto | T21 (contexto/display); T34 manual (UI ramificar) |
| Modo Chat no genera imágenes | sí | T32, T27 |

## Bugs encontrados

| ID | Severidad | Descripción | Estado |
|----|-----------|-------------|--------|
| — | — | Ninguno bloqueante detectado en suite automatizada | — |

## Huecos cerrados en paso QA

- **T32** faltaba en `useLlmChat.test.ts`; añadido mock de `openaiImages` y aserción de no invocación en `sendMessage`.
- **T24** incompleto: solo cubría `isStreaming`; añadido caso sin API key (`isImageGenConfigured` → false).

## Recomendaciones

- Ejecutar **T33–T34 manual** antes de release POC: alternar modos en un nodo y ramificar desde assistant con imagen generada.
- Prueba manual con API key real: generación inicial, edits con adjunto, iteración C7 («más oscuro» sin adjunto).
- Verificar modelo chat con visión al usar contexto con imágenes assistant (T19 cubre serialización, no respuesta API real).
- Considerar E2E (Playwright) en futuro para T33–T34 y flujo lightbox en viewport completo.
