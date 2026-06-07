# Plan técnico — req-20250606-00004

## Resumen

Añadir **modo «Crear imagen»** en el input del chat sin duplicar UI: selector de modo en sesión (`chatMode` volátil en `graphStore`), routing de envío en `ChatPanel` entre `useLlmChat` (existente) y nuevo **`useImageGen`**. La generación serializa `buildDisplayMessages()` + turno actual a **`prompt` textual** (`User:` / `Assistant:`, anotaciones `[reference image #N]` / `[generated image #N]`) y un array **`referenceImages`** (cap 16) vía **`buildImageGenRequest`**. Sin refs → `POST /v1/images/generations`; con refs → `POST /v1/images/edits` (multipart). Respuesta `b64_json` → `dataUrl` en `Message.images` del **assistant**; `isStreaming` reutilizado como «Generando…». En modo Chat, **`buildLlmContext`** pasa a incluir imágenes **assistant** como partes multimodales (V1). Sin nuevas dependencias npm; módulos nuevos bajo `src/lib/images/` y `src/hooks/useImageGen.ts`.

## Arquitectura / componentes

### Vista general (post-cambio)

```
┌────────────────────────────────────────────────────────────────────────────┐
│  ChatPanel                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ MessageList → MessageBubble (user + assistant images + lightbox)    │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ MessageInput                                                         │  │
│  │   ChatModeSelector  [ Chat | Crear imagen ]  ← chatMode (volátil)    │  │
│  │   DraftImageStrip + textarea + adjuntar + Enviar                     │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
         │ onSend(content, images)
         ▼
   chatMode === 'chat' ? useLlmChat.sendMessage
                        : useImageGen.sendImageRequest
         │
         ├─ chat ──► buildLlmContext (+ assistant images multimodal)
         │              └── chatCompletionStream
         │
         └─ image ──► buildImageGenRequest
                        ├── generations (JSON)  si referenceImages.length === 0
                        └── edits (multipart)   si referenceImages.length > 0
                              └── openaiImages.ts → b64_json → MessageImage
```

### Flujo — modo Crear imagen

1. Usuario selecciona **Crear imagen** (`setChatMode('image')`); placeholder/hint cambia; adjuntos siguen igual (req-00003).
2. **Enviar** → `useImageGen.sendImageRequest(content, draftImages?)`.
3. Validar: API key configurada, no `isStreaming`, al menos texto **o** imágenes draft **o** (sin draft) existe contexto válido para generar (texto vacío sin refs ni historial → no enviar).
4. `appendMessage(user, content, images)` → `appendMessage(assistant, '')` → `setStreaming(true)`.
5. `buildImageGenRequest(nodesById, nodeId)` lee display path **ya con** el mensaje user recién añadido.
6. Si `referenceImages.length > 0` → `imageEdit(...)`; si no → `imageGenerate(...)`.
7. Éxito: `updateMessage(nodeId, assistantId, { content: caption, images: [generated] })`; `setStreaming(false)`.
8. Error: burbuja assistant con `⚠️ Error: …`; `setStreaming(false)`.

### Flujo — iteración sin adjunto (C7)

```
Display path con última burbuja assistant.images[0]
Turno actual: texto «hazlo más oscuro», draftImages = []
         │
         ▼ buildImageGenRequest
referenceImages incluye última imagen assistant (como ref #N)
mode = 'edits'
```

### Flujo — modo Chat posterior (V1)

```
Mensaje assistant con images[] persistido
         │
         ▼ buildLlmContext
{ role: 'assistant', content: buildUserContentParts(content, images) }
         │
         ▼ chatCompletionStream (modelo con visión)
```

### Módulos afectados

| Módulo | Cambio |
|--------|--------|
| `src/lib/images/imageGenRequest.ts` | **Nuevo** — serialización prompt + refs + routing |
| `src/lib/images/openaiImages.ts` | **Nuevo** — cliente API generations/edits |
| `src/lib/images/dataUrl.ts` | Extender — `b64JsonToDataUrl`, `dataUrlToBlob`, `gifToPngBlob` (edits) |
| `src/lib/llm/config.ts` | `getImageGenConfig()`, `isImageGenConfigured()` |
| `src/vite-env.d.ts` | `VITE_OPENAI_IMAGE_*` |
| `src/lib/graph/context.ts` | `buildLlmContext` incluye assistant con `images` |
| `src/stores/graphStore.ts` | `chatMode`, `setChatMode`, `appendMessage` images en assistant, `updateMessage` |
| `src/hooks/useImageGen.ts` | **Nuevo** — orquestación generación |
| `src/hooks/useLlmChat.ts` | Sin cambio funcional salvo posible extracción de validación envío compartida |
| `src/components/chat/ChatPanel.tsx` | Routing por `chatMode` |
| `src/components/chat/MessageInput.tsx` | Selector modo, placeholder, label botón según modo |
| `src/components/chat/ChatModeSelector.tsx` | **Nuevo** — toggle Chat / Crear imagen |
| `src/components/chat/MessageBubble.tsx` | Miniaturas + lightbox para **assistant** |
| `src/styles/index.css` | Estilos selector modo activo |
| `src/test/fixtures/graph.ts` | Mensajes assistant con `images` |
| `.env.example` (si existe) o docs | Variables imagen documentadas |

### Sin cambio funcional relevante

`BranchPoint`, `branch.ts`, `buildDisplayMessages` (ramificación R2 ya soporta `images` en cualquier rol), `exportImport.ts` (validación genérica `images[]`), `GraphPanel`, `uiStore` (no persistir `chatMode` — evitar mezclar con `persist`).

## Stack y dependencias

| Tecnología | Uso |
|------------|-----|
| Vite + React 19 + TypeScript | Sin cambios |
| Zustand (`graphStore`) | `chatMode` volátil; `isStreaming` compartido chat/imagen |
| OpenAI Images API | `/v1/images/generations`, `/v1/images/edits`; `gpt-image-2`, `b64_json` |
| FileReader / Canvas API | `dataUrl` ↔ `Blob` para multipart edits; GIF→PNG si API rechaza GIF |
| Vitest + Testing Library | Tests unitarios + componentes |

**No se añaden** librerías npm nuevas.

## Modelo de datos / estado

### `chatMode` en `graphStore` (M4 — sesión, no recarga)

```typescript
export type ChatInputMode = 'chat' | 'image'

interface GraphStoreState {
  chatMode: ChatInputMode  // default 'chat'; NO en ConversationState / Dexie
  setChatMode: (mode: ChatInputMode) => void
}
```

| Evento | `chatMode` |
|--------|------------|
| `initConversation` / `hydrate` | `'chat'` |
| Usuario cambia selector | valor elegido (persiste hasta recarga) |
| `setActiveNode` | **sin cambio** (modo global de input, no por nodo) |

### `Message.images` en rol assistant (A3)

Misma interfaz `MessageImage` que user. `appendMessage` y `updateMessage` persisten `images` para **user y assistant**:

```typescript
appendMessage(nodeId, role, content, images?)  // images si array no vacío, cualquier rol
updateMessage(nodeId, messageId, { content?, images? })
```

### Config imagen (`src/lib/llm/config.ts`)

```typescript
export interface ImageGenConfig {
  apiKey: string
  model: string       // VITE_OPENAI_IMAGE_MODEL || 'gpt-image-2'
  size: string        // VITE_OPENAI_IMAGE_SIZE || '1024x1024'
  quality: 'low' | 'medium' | 'high'  // VITE_OPENAI_IMAGE_QUALITY || 'medium'
}

export function getImageGenConfig(): ImageGenConfig
export function isImageGenConfigured(): boolean  // misma regla que isApiKeyConfigured
```

### Contrato `buildImageGenRequest`

```typescript
export const MAX_IMAGE_GEN_REFS = 16
export const MAX_IMAGE_GEN_PROMPT_CHARS = 32_000

export interface ImageGenRequest {
  prompt: string
  referenceImages: MessageImage[]
  endpoint: 'generations' | 'edits'
  promptTruncated: boolean
}

export function buildImageGenRequest(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
): ImageGenRequest
```

**Serialización (C1–C4):**

- Por cada `DisplayMessage` en orden (excl. system):
  - Línea `User:` o `Assistant:` + texto (`stripImgTokensForDisplay` en user; assistant texto tal cual).
  - Por cada imagen del mensaje, en orden del array:
    - User → anotación `[reference image #N]` en la línea (o línea aparte si solo imágenes).
    - Assistant → `[generated image #N]`.
  - Cada anotación añade la imagen a `referenceImages` (mismo índice N).
- **Turno actual** ya está en display path tras `appendMessage` user.
- Bloque final:

  ```
  ---
  Generate or edit the image according to the user's latest request above.
  ```

- **Prioridad refs (C5):** imágenes del último mensaje user (draft ya persistido) primero; luego resto del hilo de más reciente a antiguo hasta cap 16.
- **C7:** si el último user no tiene `images` y `referenceImages` aún vacío tras recorrido, buscar **última** imagen en mensajes `assistant` del display path (de atrás hacia adelante) y añadirla.
- **Truncado:** si `prompt.length > 32_000`, eliminar turnos completos desde el más antiguo (manteniendo bloque final) hasta caber; `promptTruncated: true`.
- **Routing (C6):** `referenceImages.length === 0` → `generations`; si no → `edits`.

### Cliente API (`openaiImages.ts`)

```typescript
export interface ImageGenResult {
  dataUrl: string
  revisedPrompt?: string
}

export async function imageGenerate(request: ImageGenRequest, signal?: AbortSignal): Promise<ImageGenResult>
export async function imageEdit(request: ImageGenRequest, signal?: AbortSignal): Promise<ImageGenResult>
```

**generations (JSON):**

```json
{
  "model": "gpt-image-2",
  "prompt": "...",
  "n": 1,
  "size": "1024x1024",
  "quality": "medium",
  "response_format": "b64_json"
}
```

**edits (multipart `FormData`):**

| Campo | Valor |
|-------|-------|
| `model` | config.model |
| `prompt` | request.prompt |
| `n` | `1` |
| `size` | config.size |
| `quality` | config.quality |
| `image[]` | `Blob` por cada ref (hasta 16); nombre `{id}.png` |

Usar `dataUrlToBlob`; si MIME `image/gif`, convertir a PNG vía canvas (`gifToPngBlob`) antes de adjuntar.

**Respuesta:** `data[0].b64_json` → `b64JsonToDataUrl(b64, 'image/png')` → `MessageImage { id: generateId(), name: 'generated.png', dataUrl }`.

**Caption assistant (A2):** `content = userText.trim() || 'Imagen generada'` (accesible, simple).

### `buildLlmContext` extendido (V1–V2)

```typescript
...display.map((m) => {
  if ((m.role === 'user' || m.role === 'assistant') && m.images?.length) {
    const text = m.role === 'user' ? stripImgTokensForDisplay(m.content) : m.content
    return {
      role: m.role,
      content: buildUserContentParts(text, m.images),
    }
  }
  return { role: m.role, content: m.content }
})
```

Orden de imágenes: orden del array en el mensaje (V2). Reutilizar `buildUserContentParts` (misma semántica `image_url` + `detail: 'auto'`).

## Plan de implementación

### Fase 1 — Config y utilidades dataUrl

1. **`src/vite-env.d.ts`:** añadir `VITE_OPENAI_IMAGE_MODEL`, `VITE_OPENAI_IMAGE_SIZE`, `VITE_OPENAI_IMAGE_QUALITY` (opcionales).
2. **`src/lib/llm/config.ts`:** `getImageGenConfig()`, `isImageGenConfigured()`.
3. **`src/lib/images/dataUrl.ts`:** `b64JsonToDataUrl(b64, mime)`, `dataUrlToBlob(dataUrl)`, `gifToPngBlob(blob)` (canvas offscreen; fallback error claro).
4. Tests T21–T23.

### Fase 2 — buildImageGenRequest

5. **Crear `src/lib/images/imageGenRequest.ts`:**
   - `serializeDisplayTurn(msg, refCounter)` → líneas + refs acumuladas.
   - `collectReferenceImages(display, cap)` con prioridad C5/C7.
   - `truncatePrompt(lines, maxChars)` desde turnos antiguos.
   - `buildImageGenRequest(nodesById, nodeId)` export principal.
6. **Crear `src/lib/images/imageGenRequest.test.ts`** — T1–T10.
7. Actualizar **`src/test/fixtures/graph.ts`:** `makeAssistantImageMessage`, grafo con mix chat/imagen.

### Fase 3 — Cliente OpenAI Images

8. **Crear `src/lib/images/openaiImages.ts`:**
   - URLs: `https://api.openai.com/v1/images/generations`, `.../edits`.
   - `formatImageApiError(status, body)` mensajes legibles.
   - `imageGenerate` / `imageEdit` con `AbortSignal`.
9. **Crear `src/lib/images/openaiImages.test.ts`** — mock `fetch`, T11–T15.
10. **Opcional:** reexport en `src/lib/llm/index.ts` o barrel `src/lib/images/index.ts` (solo si simplifica imports).

### Fase 4 — graphStore

11. **`chatMode: 'chat'`**, `setChatMode`; reset en `initConversation` y `hydrate`.
12. **`appendMessage`:** persistir `images` para cualquier rol si `images?.length`.
13. **`updateMessage(nodeId, messageId, patch)`** para content e images (usado por `useImageGen` al finalizar).
14. Tests **`graphStore.test.ts`** — T16–T18.

### Fase 5 — buildLlmContext assistant images

15. **`src/lib/graph/context.ts`:** extender `buildLlmContext` según V1 (ver arriba).
16. Ampliar **`context.test.ts`** — T19–T21 (assistant images en contexto; ramificación con assistant images sin regresión T12–T13 req-00003).

### Fase 6 — useImageGen

17. **Crear `src/hooks/useImageGen.ts`:**
   - `sendImageRequest(content, images?)` — flujo descrito en arquitectura.
   - Reutilizar guardas de `useLlmChat` (API key, streaming).
   - Si `promptTruncated`, prefijar caption o log `console.warn` (POC: texto en burbuja «(contexto truncado)» opcional en content).
   - `AbortController` para cancelación futura (paridad con chat).
18. **`useImageGen.test.ts`** — mock `openaiImages`, T22–T24.

### Fase 7 — UI selector y routing

19. **Crear `src/components/chat/ChatModeSelector.tsx`:** dos botones/radio `Chat` | `Crear imagen`; `aria-pressed` en activo; clase `.chat-mode-active`.
20. **`MessageInput.tsx`:**
   - Integrar `ChatModeSelector` arriba del textarea.
   - Placeholder modo imagen: «Describe la imagen a generar…».
   - Botón submit: «Generando…» si `isStreaming` (ya existe); en modo imagen sin streaming: «Generar» o mantener «Enviar» (elegir uno; recomendado **«Generar»** solo si `chatMode === 'image'`).
   - `canSend` en modo imagen: texto **o** draftImages **o** permitir solo texto con historial (C7 cubre iteración).
21. **`ChatPanel.tsx`:** leer `chatMode`; `onSend` → `sendImageRequest` vs `sendMessage`.
22. **`src/styles/index.css`:** estilos selector (borde/highlight modo imagen).
23. Tests componente — T25–T27.

### Fase 8 — MessageBubble assistant

24. **`MessageBubble.tsx`:** `messageImages = images` para user **y** assistant; misma fila `ImageThumbnail` + `ImageLightbox`.
25. **`MessageBubble.test.tsx`** — T28–T29.

### Fase 9 — Persistencia y regresión

26. Verificar **`exportImport.ts`** / **`repository.test.ts`:** roundtrip mensaje assistant con `images` (T30–T31); sin cambio de `schemaVersion`.
27. **`shouldGenerateTitle`:** sin cambio (solo texto); mensaje assistant solo imagen no dispara título — aceptado P3.
28. **`ContextDebugModal`:** opcional v1 — mostrar línea `[image gen context]` si se añade helper debug; no bloqueante.
29. Ejecutar suite completa + `npm run build`.

## Plan detallado por archivo

| Archivo | Acción | Detalle |
|---------|--------|---------|
| `src/vite-env.d.ts` | Modificar | Vars `VITE_OPENAI_IMAGE_MODEL`, `_SIZE`, `_QUALITY` |
| `src/lib/llm/config.ts` | Modificar | `ImageGenConfig`, getters |
| `src/lib/images/dataUrl.ts` | Modificar | `b64JsonToDataUrl`, `dataUrlToBlob`, `gifToPngBlob` |
| `src/lib/images/imageGenRequest.ts` | **Crear** | Serialización C1–C8, truncado, routing |
| `src/lib/images/imageGenRequest.test.ts` | **Crear** | T1–T10 |
| `src/lib/images/openaiImages.ts` | **Crear** | `imageGenerate`, `imageEdit`, errores API |
| `src/lib/images/openaiImages.test.ts` | **Crear** | T11–T15 |
| `src/lib/graph/context.ts` | Modificar | `buildLlmContext` multimodal assistant |
| `src/lib/graph/context.test.ts` | Modificar | T19–T21 |
| `src/stores/graphStore.ts` | Modificar | `chatMode`, `updateMessage`, `appendMessage` assistant images |
| `src/stores/graphStore.test.ts` | Modificar | T16–T18 |
| `src/hooks/useImageGen.ts` | **Crear** | Orquestación generación |
| `src/hooks/useImageGen.test.ts` | **Crear** | T22–T24 |
| `src/components/chat/ChatModeSelector.tsx` | **Crear** | Toggle modo |
| `src/components/chat/MessageInput.tsx` | Modificar | Selector, placeholders, labels |
| `src/components/chat/MessageInput.test.tsx` | Modificar | T25–T27 |
| `src/components/chat/ChatPanel.tsx` | Modificar | Routing `onSend` |
| `src/components/chat/MessageBubble.tsx` | Modificar | Imágenes assistant |
| `src/components/chat/MessageBubble.test.tsx` | Modificar | T28–T29 |
| `src/styles/index.css` | Modificar | `.chat-mode-selector`, estado activo |
| `src/test/fixtures/graph.ts` | Modificar | Fixtures assistant + imagen |
| `src/lib/persistence/exportImport.test.ts` | Modificar | T30 assistant images export |
| `src/lib/persistence/repository.test.ts` | Modificar | T31 Dexie roundtrip assistant image |

## Tests planificados

| ID | Tipo | Archivo | Descripción | Criterio |
|----|------|---------|-------------|----------|
| T1 | unit | `imageGenRequest.test.ts` | Serializa turnos user/assistant con prefijos y texto | C1, CA historial influye |
| T2 | unit | `imageGenRequest.test.ts` | User con imágenes → anotaciones `[reference image #N]` e índices alineados con array | C1, C5 |
| T3 | unit | `imageGenRequest.test.ts` | Assistant con imágenes → `[generated image #N]` | C1 |
| T4 | unit | `imageGenRequest.test.ts` | Tokens `@img:` en user: orden de refs respeta tokens (vía display + strip) | C3, I1 |
| T5 | unit | `imageGenRequest.test.ts` | Sin imágenes en todo el hilo → `endpoint: 'generations'`, `referenceImages: []` | C6 |
| T6 | unit | `imageGenRequest.test.ts` | Con adjunto user en turno actual → `endpoint: 'edits'` | C6, I1 |
| T7 | unit | `imageGenRequest.test.ts` | Sin adjunto actual pero última assistant con imagen → ref automática + `edits` | C7, CA iteración |
| T8 | unit | `imageGenRequest.test.ts` | Más de 16 imágenes en hilo → `referenceImages.length === 16`, prioridad turno actual | C5 |
| T9 | unit | `imageGenRequest.test.ts` | Prompt >32k → trunca turnos antiguos, `promptTruncated: true`, conserva bloque final | Supuesto truncado |
| T10 | unit | `imageGenRequest.test.ts` | Incluye bloque final de instrucción generate/edit | C4 |
| T11 | unit | `openaiImages.test.ts` | `imageGenerate` POST JSON con model, size, quality, `response_format: b64_json`, `n: 1` | G1–G3, C8 |
| T12 | unit | `openaiImages.test.ts` | `imageEdit` usa `FormData` multipart con blobs por ref | C6 |
| T13 | unit | `openaiImages.test.ts` | Respuesta `b64_json` convertida a `dataUrl` válido | C8, P1 |
| T14 | unit | `openaiImages.test.ts` | Error API 4xx → mensaje legible en Error | UX error |
| T15 | unit | `openaiImages.test.ts` | GIF en ref → envía PNG (mock `gifToPngBlob`) | Supuesto GIF |
| T16 | unit | `graphStore.test.ts` | `setChatMode('image')` persiste en store; `hydrate` resetea a `'chat'` | M4 |
| T17 | unit | `graphStore.test.ts` | `appendMessage` assistant con `images` las guarda en mensaje | A3 |
| T18 | unit | `graphStore.test.ts` | `updateMessage` actualiza `content` e `images` del assistant | A1–A2 |
| T19 | unit | `context.test.ts` | `buildLlmContext` multipart para assistant con `images` | V1, CA visión chat |
| T20 | unit | `context.test.ts` | Orden imágenes assistant = orden en `images[]` | V2 |
| T21 | unit | `context.test.ts` | Rama con ancla assistant con imágenes: display hijo incluye imágenes completas | R2 |
| T22 | unit | `useImageGen.test.ts` | Mock API: append user+assistant, `setStreaming`, `updateMessage` con 1 imagen | A1, M3 |
| T23 | unit | `useImageGen.test.ts` | Error API → burbuja `⚠️ Error` y `setStreaming(false)` | Robustez |
| T24 | unit | `useImageGen.test.ts` | No envía si `isStreaming` o sin API key | M3 |
| T25 | component | `MessageInput.test.tsx` | Selector cambia `chatMode`; placeholder modo imagen visible | M1–M2, CA selector |
| T26 | component | `MessageInput.test.tsx` | Modo imagen: Enviar habilitado con solo texto (iteración C7) | I2, C7 |
| T27 | component | `MessageInput.test.tsx` | Modo chat: `onSend` no cambia comportamiento (regresión) | V2, CA no regresión |
| T28 | component | `MessageBubble.test.tsx` | Assistant con `images` renderiza miniaturas | A4, CA lightbox |
| T29 | component | `MessageBubble.test.tsx` | Clic miniatura assistant abre lightbox | A4 |
| T30 | unit | `exportImport.test.ts` | Export/import preserva `images` en mensaje assistant + `id` | P1–P2 |
| T31 | unit | `repository.test.ts` | Roundtrip Dexie con assistant `images` | P1 |
| T32 | unit | `useLlmChat.test.ts` | Modo chat no invoca `openaiImages` (regresión; mock no llamado) | CA chat no genera |
| T33 | integration | manual QA | Mezcla turnos chat + imagen mismo nodo; modo persiste | M3, CA mezcla |
| T34 | integration | manual QA | Ramificar desde texto en mensaje assistant con imagen | R1–R2 |

### Notas para QA (experto-qa)

- **Fixtures:** `dataUrl` mínimo `data:image/png;base64,iVBORw0KGgo=`; para edits mockear `fetch` y verificar `FormData`.
- **Sin red real** en CI; prueba manual con `VITE_OPENAI_IMAGE_MODEL=gpt-image-2` y API key válida.
- **Regresión req-00003:** adjuntos user, tokens, ramificación user-images, export user images — suite existente debe seguir verde.
- **Context debug:** no volcar base64 de refs en modal (si se extiende).
- T33–T34 solo manual; documentar en `qa.md`.

### Mapeo supuestos → tests

| Supuesto | Tests |
|----------|-------|
| C1–C8 serialización y routing | T1–T10, T11–T12 |
| C7 iteración sin adjunto | T7, T26 |
| G1–G3 parámetros fijos | T11 |
| M1–M4 selector y sesión | T16, T25 |
| A1–A4 respuesta assistant | T17–T18, T22, T28–T29 |
| V1–V2 visión en chat | T19–T20, T27, T32 |
| R2 ramificación assistant | T21, T34 |
| P1–P2 persistencia | T30–T31 |
| GIF en edits | T15 |

## Riesgos técnicos

| Riesgo | Mitigación |
|--------|------------|
| API edits no acepta múltiples `image[]` como se asume | Verificar schema OpenAI al implementar; fallback a primera ref + resto solo en prompt (documentar desviación en `desarrollador.md`) |
| Prompt serializado pobre vs historial nativo | Aceptado POC; tests T1–T4 validan formato estable |
| Payload JSON/IndexedDB más pesado (imágenes assistant) | `b64_json` ya en dataUrl; límites req-00003; sin compresión v1 |
| GIF rechazado en edits | `gifToPngBlob` antes de multipart (T15) |
| `assistant` multipart no soportado por modelo chat | Error API claro (patrón `formatApiError` req-00003); doc modelo con visión |
| `isStreaming` compartido bloquea envíos cruzados | Misma semántica que chat; un solo vuelo |
| Truncado 32k degrada calidad | `promptTruncated` + aviso opcional en UI |
| Confundir `Generando…` chat vs imagen | Mismo label M3; comportamiento idéntico |

## Referencias

- `system/ti/base.md` — stack POC
- `system/requerimientos/req-20250606-00004/alineacion.md` — M1–M4, C1–C8, A1–A4, V1–V2, G1–G3
- `system/requerimientos/req-20250606-00004/spec.md` — criterios de aceptación
- `system/requerimientos/req-20250606-00003/ti.md` — adjuntos, `MessageImage`, lightbox, ramificación
- Código actual: `src/lib/graph/context.ts`, `src/stores/graphStore.ts`, `src/hooks/useLlmChat.ts`, `src/components/chat/MessageInput.tsx`, `src/components/chat/MessageBubble.tsx`, `src/lib/images/*`
- [OpenAI Images API](https://platform.openai.com/docs/api-reference/images) — generations, edits, `b64_json`
