# Resumen QA — req-20250606-00003

## Estado

aprobado_qa

## Tests creados / actualizados

Los tests T1–T26 del plan TI fueron implementados por el desarrollador en el paso 3. QA verificó su existencia, ejecución y mapeo a criterios de aceptación. No se requirieron tests adicionales para cerrar cobertura planificada.

| ID | Archivo | Descripción |
|----|---------|-------------|
| T1 | `src/lib/images/validation.test.ts` | Acepta JPEG, PNG, WebP, GIF |
| T2 | `src/lib/images/validation.test.ts` | Rechaza MIME no imagen con razón clara |
| T3 | `src/lib/images/validation.test.ts` | Rechaza archivo > 5 MB |
| T4 | `src/lib/images/validation.test.ts` | `canAddMoreImages` impide superar 5 |
| T5 | `src/lib/images/tokens.test.ts` | `insertImgToken` en cursor / al final |
| T6 | `src/lib/images/tokens.test.ts` | `removeImgTokensForId` elimina ocurrencias |
| T7 | `src/lib/images/tokens.test.ts` | `parseImgTokenIds` orden de aparición |
| T8 | `src/lib/images/tokens.test.ts` | `stripImgTokensForDisplay` oculta tokens |
| T9 | `src/lib/images/llmParts.test.ts` | Sin tokens: texto + imágenes en orden array |
| T10 | `src/lib/images/llmParts.test.ts` | Con tokens: `image_url` en orden de texto |
| T11 | `src/lib/images/llmParts.test.ts` | Cada imagen con `detail: 'auto'` |
| T12 | `src/lib/graph/context.test.ts` | Rama hija: texto truncado + imágenes completas |
| T13 | `src/lib/graph/context.test.ts` | Ancla solo-imágenes presente en contexto hijo |
| T14 | `src/lib/graph/context.test.ts` | `buildLlmContext` multipart para user con images |
| T15 | `src/lib/graph/context.test.ts` | Rama sin imágenes: sin regresión |
| T16 | `src/stores/graphStore.test.ts` | `removeDraftImage` limpia tokens en `draftInput` |
| T17 | `src/stores/graphStore.test.ts` | `setActiveNode` vacía `draftImages` |
| T18 | `src/stores/graphStore.test.ts` | `appendMessage` persiste `images` en user |
| T19 | `src/lib/persistence/exportImport.test.ts` | Import/export v2 preserva images y tokens |
| T20 | `src/lib/persistence/exportImport.test.ts` | Import v1 normaliza a v2 |
| T21 | `src/lib/persistence/repository.test.ts` | Roundtrip Dexie con mensaje con `images` |
| T22 | `src/lib/llm/openai.test.ts` | Body request con `image_url` y `detail: auto` |
| T23 | `src/components/chat/MessageInput.test.tsx` | Enviar habilitado con solo imágenes |
| T24 | `src/components/chat/MessageBubble.test.tsx` | Miniaturas visibles; tokens ocultos en DOM |
| T25 | `src/components/chat/ImageLightbox.test.tsx` | Overlay y ESC invocan `onClose` |
| T26 | `src/hooks/useLlmChat.test.ts` | Envío con imágenes persiste y limpia draft |

## Ejecución

```bash
npm test
npm run build
```

## Resultados

| Test / suite | Resultado | Notas |
|--------------|-----------|-------|
| Suite completa (`vitest run`) | **pass** | 23 archivos, **74 tests**, 0 fallos |
| `src/lib/images/*.test.ts` | pass | 13 tests (T1–T11) |
| `src/lib/graph/context.test.ts` | pass | 9 tests (incl. T12–T15) |
| `src/stores/graphStore.test.ts` | pass | 6 tests (incl. T16–T18) |
| `src/lib/persistence/*.test.ts` | pass | 6 tests (T19–T21) |
| `src/lib/llm/openai.test.ts` | pass | 3 tests (T22 + legacy stream) |
| `src/components/chat/*.test.tsx` | pass | 4 tests componente (T23–T25) + ContextDebugModal |
| `src/hooks/useLlmChat.test.ts` | pass | 1 test (T26) |
| Suites legacy (req-00001/00002) | pass | Sin regresión |
| `npm run build` | **pass** | `tsc --noEmit` + `vite build` sin errores TS |

Duración ejecución tests: ~2.8 s.

## Cobertura de criterios de aceptación

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| Selector múltiple de archivos | parcial | Implementado en `MessageInput`; **manual** (file input `multiple`) |
| Pegar imagen desde portapapeles | parcial | `onPaste` en `MessageInput`; **manual** (Clipboard API) |
| Formatos JPEG/PNG/WebP/GIF | sí | T1 |
| Rechazo otros MIME con feedback | sí | T2; UI usa `alert` (manual UX) |
| Máx. 5 imágenes por mensaje | sí | T4 |
| Máx. 5 MB por imagen | sí | T3 |
| Solo rol `user` con imágenes | sí | T18 (`appendMessage` user); asistente sin strip de imágenes en UI |
| Miniaturas en draft (input) | parcial | `DraftImageStrip` en código; T23 verifica habilitación envío |
| Botón X quita imagen del draft | sí | T16 |
| X elimina tokens `@img:{id}` del textarea | sí | T16 |
| Enviar con solo imágenes / texto / ambos | sí | T23 (solo imágenes), T26 (envío); texto solo: lógica `canSend` en componente |
| Draft no persiste al cambiar nodo | sí | T17 |
| Draft no persiste al recargar | sí | T21 (Dexie no guarda `draftImages`) |
| Inserción automática tokens `@img:` | parcial | T5 (utilidad); adjuntar/clic miniatura: **manual** |
| Mensaje solo-imágenes aceptado | sí | T26, T13 |
| Sin tokens → todas imágenes orden array | sí | T9 |
| Con tokens → orden por aparición | sí | T10 |
| Imágenes post-envío solo lectura | sí | T24 (thumbs sin controles edición) |
| API multimodal texto + `image_url` | sí | T14, T22 |
| `detail: 'auto'` en partes imagen | sí | T11, T22 |
| Respuesta coherente al contenido visual | no auto | Requiere modelo multimodal real — **manual** |
| Error claro si API rechaza multimodal | parcial | `formatApiError` en `openai.ts`; **manual** con modelo sin visión |
| Miniaturas en burbujas user | sí | T24 |
| Clic miniatura abre lightbox | parcial | `MessageBubble` integra lightbox; apertura por clic: **manual** |
| Lightbox cierra con overlay / ESC | sí | T25 |
| Ramificar requiere selección de texto | sí | Tests legacy `branch.test.ts`; sin flujo desde miniatura |
| Rama hija: texto truncado en ancla | sí | T12 |
| Rama hija: todas las imágenes del ancla | sí | T12, T13 |
| Ramificación sin imágenes sin regresión | sí | T15 |
| Recarga: imágenes visibles en burbujas | sí | T21 |
| Export JSON con `dataUrl` embebido | sí | T19 |
| Import restaura UUID y tokens válidos | sí | T19 |
| Migración schemaVersion 1 → 2 | sí | T20 |
| Título automático solo con texto | sí | `openai.title.test.ts`, `title.test.ts` (P3); imágenes excluidas por diseño |
| Nodos grafo sin miniaturas | parcial | Sin componente de preview en `BranchNode`; **manual** visual |
| No regresión MVP (chat, grafo, export) | sí | 74/74 pass incl. suites req-00001/00002 |

### Criterios no automatizables (motivo)

| Criterio | Motivo |
|----------|--------|
| Pegar screenshot real | Clipboard API y binarios reales no reproducibles de forma fiable en Vitest |
| Respuesta visual coherente del LLM | Dependencia de API externa y modelo multimodal |
| Error API modelo no multimodal | `formatApiError` es función interna; verificación manual con modelo sin visión |
| File picker múltiple UX | Interacción nativa del navegador; lógica de validación cubierta por T1–T4 |
| Apertura lightbox desde burbuja | Estado local en `MessageBubble`; cierre cubierto por T25 |

## Bugs encontrados

| ID | Severidad | Descripción | Estado |
|----|-----------|-------------|--------|
| — | — | Sin bugs bloqueantes detectados en suite automatizada | — |

## Verificación manual pendiente (recomendada pre-producción)

Checklist del desarrollador / ti.md — no ejecutada en este paso QA automatizado:

1. Modelo multimodal (`gpt-4o`) + API key configurada.
2. Adjuntar 2–3 imágenes (selector múltiple) y pegar screenshot.
3. Enviar solo imágenes; verificar respuesta del asistente.
4. Lightbox desde miniatura enviada (no solo componente aislado).
5. Ramificar desde mitad de texto con 2+ imágenes en ancla → «Ver contexto».
6. Export → import en ventana limpia.
7. Modelo no multimodal → mensaje de error claro en burbuja.

## Recomendaciones

- Añadir test unitario exportando o probando `formatApiError` vía `chatCompletionStream` mockeado (refuerzo del criterio «error claro»).
- Extender `ContextDebugModal.test.tsx` con mensaje multipart para verificar resumen `[image:…]` sin base64 (nota ti.md).
- Considerar test de `MessageBubble` que simule clic en miniatura y compruebe apertura de lightbox.
- Ejecutar checklist manual antes de dar por cerrada la feature en entorno real con API.
