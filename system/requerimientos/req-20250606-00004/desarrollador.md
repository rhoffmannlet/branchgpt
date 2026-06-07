# Resumen de desarrollo — req-20250606-00004

## Estado

completado

## Archivos creados / modificados

| Archivo | Cambio |
|---------|--------|
| `src/vite-env.d.ts` | Vars opcionales `VITE_OPENAI_IMAGE_*` |
| `src/lib/llm/config.ts` | `ImageGenConfig`, `getImageGenConfig()`, `isImageGenConfigured()` |
| `src/lib/images/dataUrl.ts` | `b64JsonToDataUrl`, `dataUrlToBlob`, `gifToPngBlob` |
| `src/lib/images/dataUrl.test.ts` | **Nuevo** — T21–T23 |
| `src/lib/images/imageGenRequest.ts` | **Nuevo** — serialización prompt + refs + routing |
| `src/lib/images/imageGenRequest.test.ts` | **Nuevo** — T1–T10 |
| `src/lib/images/openaiImages.ts` | **Nuevo** — `imageGenerate`, `imageEdit`, errores API |
| `src/lib/images/openaiImages.test.ts` | **Nuevo** — T11–T15 |
| `src/lib/graph/context.ts` | `buildLlmContext` multimodal para assistant |
| `src/lib/graph/context.test.ts` | T19–T21 assistant images |
| `src/stores/graphStore.ts` | `chatMode`, `setChatMode`, `updateMessage`, `appendMessage` cualquier rol |
| `src/stores/graphStore.test.ts` | T16–T18 |
| `src/hooks/useImageGen.ts` | **Nuevo** — orquestación generación |
| `src/hooks/useImageGen.test.ts` | **Nuevo** — T22–T24 |
| `src/components/chat/ChatModeSelector.tsx` | **Nuevo** — toggle Chat / Crear imagen |
| `src/components/chat/MessageInput.tsx` | Selector, placeholder, label «Generar» |
| `src/components/chat/MessageInput.test.tsx` | T25–T27 |
| `src/components/chat/ChatPanel.tsx` | Routing por `chatMode` |
| `src/components/chat/MessageBubble.tsx` | Miniaturas + lightbox assistant |
| `src/components/chat/MessageBubble.test.tsx` | T28–T29 |
| `src/styles/index.css` | Estilos `.chat-mode-selector`, `.chat-mode-active` |
| `src/test/fixtures/graph.ts` | `makeAssistantImageMessage` |
| `src/lib/persistence/exportImport.test.ts` | T30 assistant images |
| `src/lib/persistence/repository.test.ts` | T31 Dexie roundtrip assistant |

## Implementación realizada

- **Modo Crear imagen (M1–M4):** `chatMode` volátil en `graphStore` (default `'chat'`, reset en `initConversation`/`hydrate`). `ChatModeSelector` con `aria-pressed` y clase activa. `MessageInput` adapta placeholder y botón («Generar» / «Generando…»).
- **Routing (ChatPanel):** `chatMode === 'image'` → `useImageGen.sendImageRequest`; si no → `useLlmChat.sendMessage`.
- **Serialización (C1–C8):** `buildImageGenRequest` recorre `buildDisplayMessages`, anota `[reference image #N]` / `[generated image #N]`, bloque final de instrucción, truncado >32k, cap 16 refs con prioridad turno actual (C5) y última imagen assistant (C7).
- **API imágenes:** `openaiImages.ts` — `generations` (JSON) o `edits` (multipart `image[]`); `b64_json` → `dataUrl`; GIF→PNG vía canvas en edits.
- **Respuesta assistant (A1–A4):** `useImageGen` hace append user+assistant, `setStreaming`, llama API, `updateMessage` con caption (`userText || 'Imagen generada'`) + 1 imagen. `MessageBubble` muestra imágenes de user y assistant con lightbox.
- **Visión en chat (V1–V2):** `buildLlmContext` incluye partes multimodales para mensajes assistant con `images[]`.
- **Persistencia:** Sin cambio de schema; `appendMessage`/`updateMessage` guardan `images` en assistant; export/import y Dexie cubiertos por tests T30–T31.

## Desviaciones del plan TI

| Desviación | Motivo |
|------------|--------|
| Caption con prefijo `(contexto truncado)` en content cuando `promptTruncated` | Aviso POC visible en burbuja además de `console.warn` |
| `isImageGenConfigured()` delega en `isApiKeyConfigured()` | Misma API key para chat e imágenes en POC; sin env separada |

## Instrucciones para QA

1. Configurar `.env`: `VITE_OPENAI_API_KEY`, opcional `VITE_OPENAI_IMAGE_MODEL=gpt-image-2`.
2. **Selector:** alternar Chat ↔ Crear imagen; verificar highlight activo y que el modo persiste tras enviar.
3. **Generación inicial:** modo Crear imagen + texto «un gato en el espacio» → 1 imagen + texto en burbuja assistant; miniatura abre lightbox.
4. **Edits con adjunto:** adjuntar imagen + instrucción → endpoint edits (red).
5. **Iteración C7:** tras generar, enviar solo texto «más oscuro» sin adjunto → debe refinar usando última imagen assistant.
6. **Modo Chat:** volver a Chat; enviar mensaje; verificar en «Ver contexto» que imágenes assistant aparecen como partes multimodales.
7. **Regresión req-00003:** adjuntos user, tokens, ramificación, export user images.
8. **Tests automáticos:** `npm test` — 109 tests, 27 archivos (T1–T31 planificados en ti.md salvo T32–T34 manuales).

## Limitaciones conocidas

- Parámetros imagen fijos en env (sin UI).
- `chatMode` no persiste entre recargas (sesión en memoria).
- Calidad de generación depende de serialización textual del hilo (POC).
- Modelo chat debe soportar visión para contexto con imágenes assistant.
- T33–T34 (mezcla modos, ramificar desde assistant con imagen) requieren QA manual.
