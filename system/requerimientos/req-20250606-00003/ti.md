# Plan técnico — req-20250606-00003

## Resumen

Extensión del MVP para **adjuntos de imagen múltiples** en mensajes `user`: modelo `MessageImage`, `draftImages` volátil en `graphStore`, validación cliente (MIME, 5 img × 5 MB), tokens `@img:{uuid}` con parsing dedicado, `buildLlmContext` **multimodal** (partes `text` + `image_url` con `detail: 'auto'`), UI de miniaturas en input/burbujas y **lightbox**, persistencia Dexie + export/import con **`schemaVersion: 2`**, y ramificación sin cambio de `BranchPoint` (texto truncado + **imágenes completas** del mensaje ancla). Sin nuevas dependencias npm; módulos nuevos bajo `src/lib/images/` y componentes bajo `src/components/chat/`.

## Arquitectura / componentes

### Vista general (post-cambio)

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ChatPanel                                                              │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ MessageList → MessageBubble (+ ImageThumbnailStrip, lightbox)     │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ MessageInput                                                      │  │
│  │   DraftImageStrip (thumbs + X)                                    │  │
│  │   textarea (tokens @img:{id} insertados por UI)                   │  │
│  │   [Adjuntar] file input multiple + onPaste                        │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
         │ onSend(content, images)
         ▼
   useLlmChat ──► graphStore.appendMessage(nodeId, 'user', content, images)
         │              clear draftInput + draftImages
         ▼
   buildLlmContext(nodesById, nodeId) ──► LlmMessage[] (string | multipart)
         │
         ▼
   chatCompletionStream ──► OpenAI API (messages con image_url)
```

### Flujo de datos — adjuntar y enviar

1. Usuario selecciona archivos o pega imagen en `MessageInput`.
2. `validateImageFile` / `validateClipboardImage` comprueba MIME y tamaño; `addDraftImages` en store (máx. 5 total).
3. `fileToDataUrl` genera `dataUrl`; cada imagen recibe `id: generateId()`, `name` del archivo.
4. UI inserta token `@img:{id}` en `draftInput` (al adjuntar y opcionalmente al clic en miniatura).
5. **Enviar** habilitado si `draftInput.trim()` **o** `draftImages.length >= 1`.
6. `sendMessage` → `appendMessage` con `content` + copia de `images[]`; limpia draft.
7. `buildLlmContext` resuelve orden de imágenes (reglas I6/I7) y construye partes multimodales.
8. `chatCompletionStream` serializa `content` como string o array de partes hacia OpenAI.

### Flujo de datos — ramificación con imágenes

```
Mensaje ancla (user): content + images[]
         │
         ▼ BranchPoint (solo texto seleccionable)
Rama hija buildDisplayMessages / buildLlmContext:
  content → slice(0, endOffset)     ← truncado
  images  → msg.images completo     ← atómico (R3)
```

### Módulos afectados

| Módulo | Cambio |
|--------|--------|
| `src/types/graph.ts` | `MessageImage`, `Message.images?`, `ConversationState.schemaVersion: 2` |
| `src/types/llm.ts` | `LlmContentPart`, `LlmMessage.content` union string \| partes |
| `src/types/export.ts` | `ExportPayload.schemaVersion: 1 \| 2` |
| `src/lib/images/validation.ts` | **Nuevo** — MIME, tamaño, límites |
| `src/lib/images/dataUrl.ts` | **Nuevo** — `fileToDataUrl`, helpers |
| `src/lib/images/tokens.ts` | **Nuevo** — regex, insert/remove/parse `@img:` |
| `src/lib/images/llmParts.ts` | **Nuevo** — `buildUserContentParts(content, images)` |
| `src/lib/graph/context.ts` | `DisplayMessage.images`, ramificación R3, multimodal en `buildLlmContext` |
| `src/stores/graphStore.ts` | `draftImages`, CRUD draft, `appendMessage` con images, limpieza al cambiar nodo |
| `src/hooks/useLlmChat.ts` | Enviar con imágenes; título solo texto (sin cambio semántico P3) |
| `src/lib/llm/openai.ts` | Aceptar `LlmMessage` multipart; error claro en 4xx multimodal |
| `src/lib/persistence/exportImport.ts` | Import v1 y v2; validación con `images` opcional |
| `src/components/chat/MessageInput.tsx` | Thumbs, file picker, paste, envío con imágenes |
| `src/components/chat/MessageBubble.tsx` | Thumbs enviados, ocultar tokens en render texto |
| `src/components/chat/MessageList.tsx` | Pasar `images` a `MessageBubble` |
| `src/components/chat/ImageThumbnail.tsx` | **Nuevo** — miniatura reutilizable |
| `src/components/chat/DraftImageStrip.tsx` | **Nuevo** — fila de thumbs + X en input |
| `src/components/chat/ImageLightbox.tsx` | **Nuevo** — modal ampliada (overlay / ESC) |
| `src/components/chat/ContextDebugModal.tsx` | Mostrar partes multimodales (texto + `[image]`) |
| `src/test/fixtures/graph.ts` | `makeMessageImage`, mensajes con `images` |
| `src/styles/index.css` | Estilos thumbs, strip, lightbox |

### Componentes sin cambio funcional relevante

`BranchPoint`, `branch.ts`, `useTextSelection`, `GraphPanel`, `BranchNode`, `uiStore`, layout req-00002.

## Stack y dependencias

| Tecnología | Uso |
|------------|-----|
| Vite + React 19 + TypeScript | Sin cambios |
| Zustand (`graphStore`) | `draftImages` volátil en memoria (no persist) |
| Dexie | Payload `ConversationState` v2 con `images[]` en mensajes |
| FileReader API | `file` → `dataUrl` en cliente |
| Clipboard API | `paste` de `image/*` en textarea |
| OpenAI Chat Completions | Mensajes user con `content: [{ type, ... }]` |
| Vitest + Testing Library | Tests unitarios + componentes ligeros |

**No se añaden** librerías de compresión, crop ni upload a CDN.

## Modelo de datos / estado

### Tipo `MessageImage` (`src/types/graph.ts`)

```typescript
export interface MessageImage {
  id: string      // UUID v4 (generateId)
  name: string    // nombre de archivo original o 'paste.png'
  dataUrl: string // data:image/jpeg;base64,... (completo, embebido)
}
```

### Extensión `Message`

```typescript
export interface Message {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  images?: MessageImage[]  // solo rol user en práctica; opcional para migración
}
```

### `ConversationState` y export — `schemaVersion: 2`

```typescript
export interface ConversationState {
  schemaVersion: 2
  rootId: string
  nodesById: Record<string, GraphNode>
  activeNodeId: string
  updatedAt: number
}
```

```typescript
export interface ExportPayload {
  schemaVersion: 1 | 2
  exportedAt: string
  conversation: ConversationState  // v2 cuando exporta app actualizada
}
```

**Migración suave v1 → v2:**

| Origen | Comportamiento |
|--------|----------------|
| JSON export `schemaVersion: 1` | `parseImportFile` acepta; mensajes sin `images` válidos; tras import el store opera en v2 al guardar |
| IndexedDB payload v1 | `loadConversation` + `hydrate`: mensajes sin campo `images` → `undefined` |
| Export desde app nueva | `schemaVersion: 2`, `images` con `id`, `name`, `dataUrl` |

`validateConversation` acepta `schemaVersion` 1 o 2; normaliza a 2 en memoria si hace falta (`{ ...state, schemaVersion: 2 }`).

### Estado draft en `graphStore`

```typescript
interface GraphStoreState {
  draftInput: string
  draftImages: MessageImage[]   // NO persistido

  addDraftImages: (files: MessageImage[]) => void  // respeta máx. 5
  removeDraftImage: (id: string) => void           // quita + limpia tokens en draftInput
  clearDraftImages: () => void

  appendMessage: (
    nodeId: string,
    role: MessageRole,
    content: string,
    images?: MessageImage[],
  ) => string
}
```

**Reglas de volatilidad del draft:**

| Evento | `draftInput` | `draftImages` |
|--------|--------------|---------------|
| `setActiveNode` | sin cambio (comportamiento actual) | **`clearDraftImages()`** |
| `hydrate` / `initConversation` | `''` | `[]` |
| `createBranch` | pre-rellena selección | `[]` |
| Envío exitoso | `''` | `[]` |

### Tipos LLM multimodales (`src/types/llm.ts`)

```typescript
export type LlmContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail: 'auto' } }

export interface LlmMessage {
  role: 'user' | 'assistant' | 'system'
  content: string | LlmContentPart[]
}
```

`assistant` y `system` siguen siendo `string` en v1 de esta feature.

### `DisplayMessage` extendido (`context.ts`)

```typescript
export interface DisplayMessage {
  nodeId: string
  messageId: string
  role: MessageRole
  content: string
  images?: MessageImage[]
}
```

### Tokens `@img:{id}` (`src/lib/images/tokens.ts`)

```typescript
const IMG_TOKEN_RE = /@img:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi

export function parseImgTokenIds(content: string): string[]
export function insertImgToken(content: string, imageId: string, atCursor?: number): string
export function removeImgTokensForId(content: string, imageId: string): string
export function stripImgTokensForDisplay(content: string): string  // UI burbuja
```

**Reglas de resolución LLM (`buildUserContentParts` en `llmParts.ts`):**

| Condición | Partes enviadas al modelo |
|-----------|---------------------------|
| Sin `images` o array vacío | `{ type: 'text', text: content }` único (string legacy) |
| Con imágenes, **sin** tokens `@img:` en `content` | Si hay texto: parte texto + todas las imágenes en **orden del array**; si solo imágenes: solo partes `image_url` |
| Con imágenes **y** tokens `@img:` | Recorrer tokens en orden de aparición; entre tokens, segmentos de texto; cada token → `image_url` del `id` (omitir token huérfano); imágenes no referenciadas **no** se envían (UI inserta token al adjuntar) |

Cada `image_url`: `{ url: dataUrl, detail: 'auto' }` (P4).

### Validación de imágenes (`validation.ts`)

```typescript
export const MAX_IMAGES_PER_MESSAGE = 5
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

export function validateImageFile(file: File): { ok: true } | { ok: false; reason: string }
export function canAddMoreImages(currentCount: number, adding: number): boolean
```

Feedback al usuario: `alert` o texto inline bajo el input (mínimo viable: `window.alert` o span `.image-error` en `MessageInput`).

### Ramificación — cambio en `buildDisplayMessages`

En el bloque `msg.id === bp.messageId`:

```typescript
const truncated = msg.content.slice(0, bp.endOffset)
const hasImages = (msg.images?.length ?? 0) > 0
if (truncated.trim() || hasImages) {
  messages.push({
    nodeId: node.id,
    messageId: msg.id,
    role: msg.role,
    content: truncated,
    images: msg.images,  // TODAS — R3
  })
}
break
```

Corregir el guard actual `if (truncated.trim())` que **descartaría** mensajes solo-imagen en ancla.

### `buildLlmContext` multimodal

```typescript
export function buildLlmContext(...): LlmMessage[] {
  const display = buildDisplayMessages(...)
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...display.map((m) => {
      if (m.role === 'user' && m.images?.length) {
        return {
          role: 'user' as const,
          content: buildUserContentParts(m.content, m.images),
        }
      }
      return { role: m.role, content: m.content }
    }),
  ]
}
```

### UI — componentes

| Componente | Responsabilidad |
|------------|-----------------|
| `ImageThumbnail` | `<img src={dataUrl} alt={name}>`, tamaño fijo ~64px, `onClick`, opcional botón X |
| `DraftImageStrip` | Mapea `draftImages`; X → `removeDraftImage`; clic → `insertImgToken` en cursor |
| `ImageLightbox` | Overlay `.dialog-overlay`, imagen centrada, `onClick` overlay cierra, `useEffect` ESC |
| `MessageInput` | `<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden>`, botón adjuntar, `onPaste` si `clipboardData.types` incluye `image` |
| `MessageBubble` | `stripImgTokensForDisplay(content)` en markdown; debajo, strip de thumbs (solo user, solo lectura) |

**Render de tokens en burbuja:** no mostrar `@img:uuid` al usuario; las miniaturas son la representación visual. El texto visible excluye tokens.

**Lightbox:** estado local en `MessageBubble` o `MessageList` (`lightboxImage: MessageImage | null`).

### `ContextDebugModal`

Para mensajes multipart, renderizar resumen legible:

- Partes `text` → `<pre>` como ahora.
- Partes `image_url` → línea `[image: {name o id truncado}, detail: auto]` (no volcar base64 completo).

### `shouldGenerateTitle` / título

Sin cambio: `titleMessages` solo `content` string de últimos turnos; **no** incluir `images` (P3). Mensajes user solo-imagen pueden no disparar título si `content` vacío tras strip — comportamiento aceptado.

## Plan de implementación

### Fase 1 — Tipos y validación

1. Añadir `MessageImage`, extender `Message`, `ConversationState.schemaVersion: 2`.
2. Extender `LlmMessage` / `LlmContentPart` en `types/llm.ts`.
3. Actualizar `ExportPayload` a `schemaVersion: 1 | 2`.
4. Crear `src/lib/images/validation.ts` y `dataUrl.ts`.
5. Crear `src/lib/images/tokens.ts` con tests unitarios tempranos.
6. Crear `src/lib/images/llmParts.ts` con `buildUserContentParts`.

### Fase 2 — Contexto y ramificación

7. Extender `DisplayMessage` y `buildDisplayMessages` (R3, mensaje ancla solo-imágenes).
8. Actualizar `buildLlmContext` para multipart user.
9. Ampliar `context.test.ts` (imágenes en rama, orden tokens, sin tokens).
10. Actualizar fixtures `makeMessage` / `makeMessageImage`.

### Fase 3 — Store

11. Añadir `draftImages` y acciones `addDraftImages`, `removeDraftImage`, `clearDraftImages`.
12. `removeDraftImage`: eliminar del array y `setDraftInput(removeImgTokensForId(...))`.
13. Extender `appendMessage` con parámetro opcional `images` (solo persistir si `role === 'user'` y array no vacío).
14. `setActiveNode`: llamar `clearDraftImages()`.
15. `getConversationState`: `schemaVersion: 2`.
16. Tests `graphStore` para draft y append con imágenes.

### Fase 4 — API LLM

17. `openai.ts`: serializar `messages` tal cual (OpenAI acepta array en `content`).
18. Mensaje de error legible si status 400/422 menciona vision/multimodal.
19. Tests: función helper `formatMessageForApi` o snapshot del body con partes imagen.

### Fase 5 — Persistencia y export/import

20. `exportImport.ts`: aceptar import v1 y v2; exportar siempre v2.
21. `validateConversation`: normalizar schemaVersion; validar estructura `images` si presente.
22. Tests roundtrip con mensaje que incluye `images` y tokens en `content`.
23. Verificar que Dexie guarda payload grande (sin cambio de schema Dexie — blob JSON en `payload`).

### Fase 6 — UI input (draft)

24. Crear `ImageThumbnail.tsx`, `DraftImageStrip.tsx`.
25. Refactor `MessageInput`: adjuntar, paste, strip, habilitar enviar con imágenes.
26. Al adjuntar: `addDraftImages` + `insertImgToken` por cada imagen nueva.
27. Cambiar firma `onSend: (content: string, images: MessageImage[]) => void`.

### Fase 7 — UI historial y lightbox

28. Crear `ImageLightbox.tsx`.
29. `MessageBubble`: thumbs + strip tokens en display; abrir lightbox al clic.
30. `MessageList`: resolver `images` del mensaje original vía `nodesById` (o pasar desde `DisplayMessage` si se extiende el map).
31. Estilos CSS para `.draft-image-strip`, `.message-images`, `.image-lightbox`.

### Fase 8 — Integración chat

32. `useLlmChat.sendMessage`: aceptar imágenes del store draft; validar al menos texto o imágenes; `appendMessage` con copia profunda de `draftImages`.
33. Actualizar `ContextDebugModal` para multipart.
34. Checklist manual: file + paste, envío solo imágenes, streaming, ramificar con imágenes, recarga, export/import.

### Fase 9 — Verificación no regresión

35. Ejecutar suite completa; confirmar tests previos de contexto/branch/export sin regresión.
36. `npm run build` sin errores TS.

## Tests planificados

| ID | Tipo | Archivo | Descripción | Criterio spec |
|----|------|---------|-------------|---------------|
| T1 | unit | `src/lib/images/validation.test.ts` | `validateImageFile` acepta JPEG, PNG, WebP, GIF | CA carga — formatos admitidos |
| T2 | unit | `src/lib/images/validation.test.ts` | Rechaza MIME no imagen (p. ej. `application/pdf`) con razón clara | CA carga — otros tipos rechazados |
| T3 | unit | `src/lib/images/validation.test.ts` | Rechaza archivo > 5 MB | CA carga — límite tamaño |
| T4 | unit | `src/lib/images/validation.test.ts` | `canAddMoreImages` impide superar 5 en total | CA carga — máx. 5 imágenes |
| T5 | unit | `src/lib/images/tokens.test.ts` | `insertImgToken` añade `@img:{uuid}` en posición de cursor | CA tokens — inserción automática |
| T6 | unit | `src/lib/images/tokens.test.ts` | `removeImgTokensForId` elimina todas las ocurrencias del id | CA draft — X quita tokens |
| T7 | unit | `src/lib/images/tokens.test.ts` | `parseImgTokenIds` devuelve ids en orden de aparición | CA tokens — orden con @img |
| T8 | unit | `src/lib/images/tokens.test.ts` | `stripImgTokensForDisplay` oculta tokens en texto mostrado | CA historial — UI sin UUID crudo |
| T9 | unit | `src/lib/images/llmParts.test.ts` | Sin tokens: todas las imágenes en orden del array tras texto (o solo imágenes) | CA tokens — regla I6 |
| T10 | unit | `src/lib/images/llmParts.test.ts` | Con tokens: partes `image_url` en orden de aparición en texto | CA tokens — regla I7 |
| T11 | unit | `src/lib/images/llmParts.test.ts` | Cada parte imagen incluye `detail: 'auto'` | CA API — detail auto |
| T12 | unit | `src/lib/graph/context.test.ts` | Mensaje ancla con imágenes: texto truncado + `images` completas en display hija | CA ramificación — imágenes completas R3 |
| T13 | unit | `src/lib/graph/context.test.ts` | Ancla solo-imágenes (content vacío): mensaje presente en contexto hijo con todas las imágenes | CA ramificación — no perder solo-imágenes |
| T14 | unit | `src/lib/graph/context.test.ts` | `buildLlmContext` emite `content` multipart para user con `images` | CA API — texto + image_url |
| T15 | unit | `src/lib/graph/context.test.ts` | Rama sin imágenes: comportamiento idéntico a tests T2/T3 existentes | CA no regresión ramificación |
| T16 | unit | `src/stores/graphStore.test.ts` | `addDraftImages` + `removeDraftImage` actualiza `draftImages` y limpia tokens en `draftInput` | CA draft — X y coherencia U2 |
| T17 | unit | `src/stores/graphStore.test.ts` | `setActiveNode` vacía `draftImages` sin borrar historial del nodo destino | CA draft — no persiste al cambiar nodo |
| T18 | unit | `src/stores/graphStore.test.ts` | `appendMessage` persiste `images` en mensaje user del nodo | CA persistencia — datos en grafo |
| T19 | unit | `src/lib/persistence/exportImport.test.ts` | Export/import v2 preserva `images[].id`, `name`, `dataUrl` y `content` con tokens | CA persist — export/import UUID P2 |
| T20 | unit | `src/lib/persistence/exportImport.test.ts` | Import `schemaVersion: 1` sin `images` sigue siendo válido | CA persist — migración v1 |
| T21 | unit | `src/lib/persistence/repository.test.ts` | Roundtrip Dexie con mensaje que contiene `images` | CA persist — recarga navegador P1 |
| T22 | unit | `src/lib/llm/openai.test.ts` | Body de request incluye array `content` con `image_url` cuando mensaje es multimodal | CA API — envío multimodal |
| T23 | component | `src/components/chat/MessageInput.test.tsx` | Botón Enviar habilitado con `draftImages.length > 0` y texto vacío | CA draft — envío solo imágenes U5 |
| T24 | component | `src/components/chat/MessageBubble.test.tsx` | Renderiza miniaturas cuando `images` presentes; no muestra tokens `@img:` en DOM | CA historial — miniaturas |
| T25 | component | `src/components/chat/ImageLightbox.test.tsx` | Clic overlay y tecla ESC invocan `onClose` | CA lightbox — cierre |
| T26 | unit | `src/hooks/useLlmChat.test.ts` | Mock API: envío con imágenes llama `appendMessage` con `images`; draft limpiado | CA envío — integración store+hook |

### Notas para QA (experto-qa)

- **Fixtures de imagen:** usar `dataUrl` mínimo válido `data:image/png;base64,iVBORw0KGgo=` en tests; no binarios reales.
- **OpenAI en tests:** mockear `fetch`; no llamadas de red.
- **Tests manuales obligatorios:** pegar screenshot real, modelo multimodal configurado, bifurcar desde mitad de texto con 2+ imágenes en ancla, export → import en ventana limpia.
- **Contexto debug:** verificar que JSON copiado no incluye megabytes de base64 (resumen de imágenes).
- Renumerar tests existentes en `context.test.ts` (T1–T3 legacy) si colisionan con IDs nuevos en archivo — los IDs T12–T15 de este plan son **nuevos casos** de imágenes; mantener describe previos intactos.

### Mapeo rápido supuestos → tests

| Supuesto | Tests |
|----------|-------|
| I2 límites MIME/tamaño/cantidad | T1–T4 |
| I5–I7 tokens y orden LLM | T5–T11 |
| R3 imágenes atómicas en rama | T12–T13 |
| U2, U5 draft | T6, T16–T17, T23 |
| P1–P2 persistencia | T18–T21 |
| P4 detail auto | T11 |
| U3 lightbox | T25 |

## Riesgos técnicos

| Riesgo | Mitigación |
|--------|------------|
| Payload IndexedDB/JSON muy grande (base64) | Límites 5×5 MB; aceptado POC; sin compresión v1 |
| Modelo no multimodal (error API) | Parsear respuesta 4xx; mensaje usuario claro en burbuja asistente (T22) |
| Tokens huérfanos tras edición manual del textarea | UI inserta tokens; strip al quitar draft; tests T6 |
| Ancla solo-imágenes perdida en rama | Guard `truncated.trim() \|\| hasImages` en context.ts (T13) |
| `MarkdownRenderer` rompe con tokens `@img:` | `stripImgTokensForDisplay` antes de render (T8, T24) |
| Regresión contexto texto-only | T15 + suite existente context.test |
| Memoria al pegar imágenes grandes | Validar tamaño antes de `readAsDataURL` |
| Clipboard sin imagen en paste mixto | Comprobar `items` del clipboard; no interferir paste de texto |
| Duplicar IDs de imagen en draft | `addDraftImages` ignora o regenera si colisión (improbable con UUID) |

## Referencias

- `system/ti/base.md` — stack POC
- `system/requerimientos/req-20250606-00003/alineacion.md` — supuestos I1–I8, U1–U5, R1–R3, P1–P4
- `system/requerimientos/req-20250606-00003/spec.md` — criterios de aceptación
- `system/requerimientos/req-20250606-00003/negocio.md` — flujos de usuario
- `system/requerimientos/req-20250606-00001/ti.md` — MVP chat, contexto, persistencia
- `system/requerimientos/req-20250606-00002/ti.md` — layout chat actual
- Código actual: `src/types/graph.ts`, `src/stores/graphStore.ts`, `src/lib/graph/context.ts`, `src/components/chat/MessageInput.tsx`, `src/hooks/useLlmChat.ts`, `src/lib/llm/openai.ts`, `src/lib/persistence/exportImport.ts`
- [OpenAI — Vision guide](https://platform.openai.com/docs/guides/vision) — formato `image_url` en chat completions
