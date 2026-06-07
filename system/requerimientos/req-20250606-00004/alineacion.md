# Alineación — req-20250606-00004

## Resultado

`resuelto_con_usuario` — respuestas explícitas del usuario en ronda 1 + supuestos documentados para parámetros fijos v1.

## Resumen del requerimiento (entendido)

Añadir un **selector de modo** en el input del chat: **Chat** (actual) y **Crear imagen**. La UI del input es **idéntica** en ambos modos (texto, adjuntos, enviar).

En modo **Crear imagen**:

- Se usa **todo el contexto de la rama** como si fuera un mensaje de chat (historial user + assistant, incluyendo imágenes generadas previas y adjuntos), pero la llamada va a la **API de generación de imágenes OpenAI** con modelo **`gpt-image-2`** — no a chat completions.
- Por cada envío: **1 imagen** generada.
- Respuesta del asistente: **imagen + texto**; la imagen con la misma UX de miniatura y **lightbox** (zoom) que adjuntos user.
- El modo **permanece seleccionado** hasta que el usuario lo cambie; se puede **mezclar** turnos chat y turnos imagen en el mismo nodo.
- Al volver a **modo chat**, las imágenes generadas **entran al contexto** del LLM multimodal (visión).
- Adjuntos en modo imagen: **mismas reglas** que req-20250606-00003 (5 img, 5 MB, formatos, file + paste, tokens `@img:`).
- **Iteración sin adjuntar** (ej. «hazlo más oscuro»): usar automáticamente la **última imagen generada** del hilo como referencia (`edits`).
- **Ramificación**: mismas reglas que req-00003 (ancla en texto; imágenes del mensaje ancla completas en rama hija); aplica también a mensajes assistant con imagen generada.
- **Persistencia**: imágenes generadas en IndexedDB y export/import JSON (`dataUrl`).

Complementa req-20250606-00003; revierte explícitamente el OUT «imágenes generadas por asistente» **solo en modo Crear imagen**.

## Consideraciones de negocio

- Refuerza BranchGPT como espacio de trabajo visual por rama: iterar descripciones, refinar con texto, bifurcar variantes.
- Usuario POC sin cambio; coste y latencia de generación aceptables para uso personal.
- Modo chat sin selector en «Crear imagen» **no** genera imágenes (sin regresión del contrato req-00003).
- Indicador visual claro del modo activo antes de enviar.
- Título automático de nodo: solo texto (sin imágenes), coherente con req-00003.

## Consideraciones técnicas (TI)

- Viabilidad **alta** sobre stack actual.
- La API `/v1/images/generations` y `/v1/images/edits` no aceptan historial nativo; **serializar** `buildDisplayMessages()` a `prompt` textual + recoger imágenes de referencia (cap 16 API).
- Routing: si hay imágenes relevantes en contexto o adjuntos → **`edits`** (multipart); si no → **`generations`**.
- Última imagen assistant del hilo como ref automática en iteraciones sin adjunto (pregunta 7).
- Respuesta: `b64_json` → `dataUrl` para persistencia (URLs API expiran).
- Reutilizar `Message.images` en rol **assistant**; extender `MessageBubble` para mostrar imágenes assistant.
- Nuevo hook/módulo (`useImageGen` / `openaiImages.ts`, `buildImageGenRequest`); `isStreaming` como estado «generando…» (sin streaming real).
- Parámetros v1 **fijos** (config env): `gpt-image-2`, `size` 1024×1024, `quality` medium, `n=1`.
- GIF en adjuntos: convertir o excluir en modo imagen si la API no acepta GIF en edits.
- Truncado de prompt si >32k chars: truncar turnos antiguos con aviso o error visible (supuesto POC).

## Preguntas y respuestas

| # | Pregunta | Respuesta |
|---|----------|-----------|
| 1 | ¿Qué entra en «toda la conversación»? | **Todo**, como un mensaje de chat, pero apuntando a la API de crear imágenes |
| 2 | ¿Cuántas imágenes por envío? | **1** por respuesta |
| 3 | ¿Burbuja assistant solo imagen o imagen + texto? | **Imagen y texto**; preview con zoom/lightbox para la imagen |
| 4 | ¿El modo persiste o vuelve a chat tras enviar? | **Queda seleccionado** hasta cambio manual |
| 5 | ¿Mezcla chat + imagen; imágenes generadas en contexto chat? | **Sí** |
| 6 | ¿Mismos límites de adjuntos en modo imagen? | **Sí** |
| 7 | ¿Iteración sin adjuntar usa última imagen generada? | **OK** (sí) |
| 8 | ¿Ramificación igual que req-00003? | **Mismas reglas** (incl. assistant con imagen) |
| 9 | ¿Persistencia + parámetros fijos v1? | **OK** |

## Supuestos acordados

### Modo y UI (M1–M4)

- **M1:** Selector visible en zona del input: «Chat» | «Crear imagen»; default **Chat**.
- **M2:** Placeholder o hint distinto en modo imagen (ej. «Describe la imagen a generar…»).
- **M3:** Mismo botón Enviar; etiqueta «Generando…» mientras procesa imagen.
- **M4:** Modo no persiste entre sesiones salvo que se implemente en store global (supuesto: **persiste en sesión** en memoria/uiStore; no entre recargas — alineado a draft de imágenes req-00003).

### Contexto e API (C1–C8)

- **C1:** Serialización de turnos: prefijos `User:` / `Assistant:`; anotar imágenes como `[reference image #N]` / `[generated image #N]` alineadas con array de refs.
- **C2:** Incluir **todos** los turnos del display path (user + assistant texto + imágenes del hilo como refs o anotaciones).
- **C3:** Turno actual: texto + adjuntos draft; tokens `@img:` respetan orden.
- **C4:** Bloque final en prompt: instrucción de generar/editar según última petición user.
- **C5:** `referenceImages`: adjuntos turno actual + imágenes user/assistant del hilo, prioridad turno actual → más recientes; máx. **16** (API).
- **C6:** Sin refs en contexto → `POST /v1/images/generations`; con refs → `POST /v1/images/edits`.
- **C7:** Sin adjunto en turno actual pero hay última imagen assistant → incluirla en refs (`edits`).
- **C8:** Modelo `gpt-image-2`; `response_format: b64_json`.

### Respuesta assistant (A1–A4)

- **A1:** Exactamente **1** imagen por turno (`n=1`).
- **A2:** `content` del assistant: texto breve (prompt efectivo resumido, caption fijo «Imagen generada», o texto opcional del usuario reflejado — implementación elige lo más simple con accesibilidad).
- **A3:** `images[]` en mensaje assistant con `id`, `name`, `dataUrl`.
- **A4:** Miniatura + lightbox reutilizando `ImageThumbnail` / `ImageLightbox`.

### Chat multimodal posterior (V1–V2)

- **V1:** En modo chat, `buildLlmContext` incluye imágenes de mensajes **assistant** generados (mismo tratamiento que user: partes multimodal).
- **V2:** Orden de imágenes assistant en contexto: según orden del mensaje en el hilo.

### Adjuntos modo imagen (I1–I3)

- **I1:** Mismas reglas I1–I8 de req-00003 para adjuntos user.
- **I2:** Mensaje solo imágenes de referencia válido.
- **I3:** Referencias opcionales; no obligatorio adjuntar.

### Ramificación (R1–R3)

- **R1:** Ancla solo en **texto** seleccionable (user o assistant con texto).
- **R2:** En mensaje ancla truncado: **todas** las `images[]` del mensaje (user o assistant) van completas a rama hija.
- **R3:** Imágenes no seleccionables como ancla directa en v1.

### Persistencia (P1–P3)

- **P1:** Imágenes assistant en Dexie y export JSON v2.
- **P2:** `imageId` preservado en export/import.
- **P3:** Título automático: solo texto de mensajes, sin imágenes.

### Parámetros fijos v1 (G1–G3)

- **G1:** `VITE_OPENAI_IMAGE_MODEL=gpt-image-2`
- **G2:** `size=1024x1024`, `quality=medium`
- **G3:** Sin UI de parámetros avanzados en v1 (`thinking`, `n>1`, etc.)

### Alcance IN / OUT v1

| **IN** | **OUT** |
|--------|---------|
| Selector Chat / Crear imagen | Parámetros UI (size, quality, n) |
| API gpt-image-2 (generations + edits) | Chat completions para generar imagen |
| Contexto serializado desde grafo | Responses API / orquestación opaca |
| 1 imagen + texto por turno assistant | n>1 variaciones |
| Lightbox en imágenes assistant | Inpainting / máscaras en cliente |
| Mezcla modos en mismo nodo | Modo imagen en nodos del grafo (solo chat) |
| Imágenes assistant en contexto chat (visión) | Segundo proveedor de imagen |
| Persist + export dataUrl | Compresión automática post-generación |
| Ramificación coherente req-00003 | Ramificar desde miniatura sola |
| Iteración sobre última imagen generada | Llamada auxiliar chat para resumir contexto (salvo truncado >32k futuro) |

## Criterios de éxito

- El usuario alterna entre Chat y Crear imagen; el modo activo es obvio y persiste hasta cambio manual.
- En Crear imagen, con texto y/o referencias, obtiene **1 imagen + texto** del asistente.
- La imagen se ve en miniatura y se amplía con lightbox.
- El historial de la rama influye en la generación (serialización completa del display path).
- Adjuntos y límites iguales a req-00003; iteración sin adjunto usa última imagen generada.
- En modo chat posterior, imágenes generadas entran al contexto multimodal.
- Persistencia en recarga y export/import.
- Ramificación coherente con req-00003 para mensajes con imágenes assistant.
- Modo chat sin «Crear imagen» no genera imágenes.

## Notas de cierre

Alineación cerrada tras una ronda de preguntas y respuestas explícitas del usuario. Parámetros fijos v1 y serialización de contexto validados por expertos negocio y TI en ronda inicial; sin dudas bloqueantes tras respuestas del usuario.

## Decisión de continuar

Usuario confirmó invocación de coordinador-implementacion (2025-06-06).
