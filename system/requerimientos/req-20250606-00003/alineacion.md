# Alineación — req-20250606-00003

## Resultado

`resuelto_con_usuario` — respuestas explícitas del usuario + supuestos documentados para referencias texto↔imagen y ramificación.

## Resumen del requerimiento (entendido)

Añadir **adjuntos de imagen múltiples** a mensajes de usuario en el chat de BranchGPT:

- Cargar desde **dispositivo** (selector de archivos) y **portapapeles** (pegar).
- **Solo imágenes** (JPEG, PNG, WebP, GIF); máx. **5** por mensaje, **5 MB** cada una.
- Mensaje puede ser **solo imágenes** (texto opcional).
- Cada imagen tiene **`id` interno** (UUID) además del **nombre de archivo**; el texto puede **referenciarlas** con tokens `@img:{id}` (inserción desde UI, no UUID manual).
- Las imágenes se envían al **asistente vía API multimodal** (visión); sin eso no tiene sentido la feature.
- En el chat: **miniaturas**; **clic → vista ampliada** (lightbox).
- **Borrador:** miniaturas en el input con botón **X** para quitar; al quitar, se eliminan también los tokens `@img:{id}` del texto del draft.
- **Persistencia** en IndexedDB y en **export/import JSON** (data URLs embebidas).
- **Ramificación:** mismo mecanismo actual (selección de texto + `BranchPoint`); en el mensaje ancla, el **texto se trunca** por offset y las **imágenes del mensaje van completas** (unidad atómica, «línea completa»).

Requerimiento **independiente**; amplía deliberadamente el OUT multimodal del MVP (req-20250606-00001).

## Consideraciones de negocio

- Refuerza el chat como espacio de trabajo visual (screenshots, diagramas, comparaciones) sin abandonar el foco en **ramas y contexto**.
- Usuario objetivo sin cambio: POC personal/local.
- Solo mensajes **de usuario** llevan imágenes; el asistente sigue en texto/markdown.
- Generación de **título de nodo** ignora imágenes (solo texto de últimos turnos).
- Riesgo de JSON/export pesado aceptado en POC; riesgo de coste API vision aceptable para uso personal.
- Sin imágenes en nodos del grafo, sin edición post-envío, sin audio/PDF/vídeo, sin imágenes generadas por el asistente.

## Consideraciones técnicas (TI)

- Viabilidad **alta** sobre stack actual (React, Zustand, Dexie, fetch OpenAI streaming).
- Extender `Message` con `images?: MessageImage[]` (`id`, `name`, `dataUrl`).
- Draft: `draftImages` en store/UI; no persiste entre sesiones ni al cambiar de nodo.
- `buildLlmContext`: mensajes user con partes `{ type: 'text' }` + `{ type: 'image_url' }`; orden según tokens `@img:` en texto o, si no hay tokens, orden del array.
- Ramificación: `BranchPoint` sin cambios; imágenes **no** son ancla de selección; en mensaje ancla truncado → **todas** las imágenes de ese mensaje en contexto hijo.
- `schemaVersion` 2 o campo opcional con migración suave desde v1.
- Modelo chat asumido multimodal; error claro si la API rechaza.
- Lightbox modal simple (clic fuera / ESC cierra).

## Preguntas y respuestas

| # | Pregunta | Respuesta |
|---|----------|-----------|
| 1 | ¿Mensaje solo imágenes (sin texto)? | **Sí** |
| 2 | ¿Límites 5 img / 5 MB / JPEG·PNG·WebP·GIF? | **OK** |
| 3 | ¿Ramificación con imágenes? | **Tal como ahora — línea completa:** texto truncado por offset; **todas** las imágenes del mensaje ancla en la rama hija |
| 4 | ¿Persistencia recarga + export/import? | **Sí** |
| 5 | ¿Selector archivos + pegar portapapeles? | **Ambos** |
| 6 | ¿Quitar imágenes del borrador (X en miniaturas)? | **Sí**; miniaturas en input antes de enviar |
| 7 | ¿Id interno por imagen además del nombre? | **Sí** — UUID; referencias en texto vía `@img:{id}` (inserción desde UI al adjuntar/clic en miniatura) |

## Supuestos acordados

### Imágenes y mensajes (I1–I8)

- **I1:** Solo rol `user` adjunta imágenes.
- **I2:** Hasta 5 imágenes, 5 MB c/u; MIME validado en cliente.
- **I3:** Texto opcional si hay ≥1 imagen válida.
- **I4:** Cada imagen: `id` (UUID), `name` (filename), `dataUrl` (base64).
- **I5:** Token de referencia: `@img:{id}` en `content`; inserción automática desde UI (no teclear UUID).
- **I6:** Sin tokens `@img:` en el texto → se envían **todas** las imágenes del mensaje en orden del array.
- **I7:** Con tokens → orden de envío al LLM según aparición en el texto.
- **I8:** Post-envío: imágenes solo lectura en burbuja; borrar turno elimina sus imágenes.

### Borrador y UI (U1–U5)

- **U1:** Miniaturas en `MessageInput` antes de enviar; botón X por imagen.
- **U2:** Al quitar imagen del draft, eliminar su `@img:{id}` del textarea.
- **U3:** Miniaturas en burbujas enviadas; clic abre lightbox.
- **U4:** File picker `multiple` + paste de imagen desde portapapeles.
- **U5:** Enviar habilitado con texto **o** ≥1 imagen en draft.

### Ramificación (R1–R3)

- **R1:** Sin cambio en UX de ramificar: selección de **texto** en burbuja.
- **R2:** Imágenes no seleccionables como ancla de rama en v1.
- **R3:** En contexto de rama hija, mensaje ancla: texto `slice(0, endOffset)` + **todas** las `images[]` de ese mensaje.

### Persistencia y API (P1–P4)

- **P1:** Imágenes en grafo (Dexie) y export JSON con `dataUrl` completo.
- **P2:** `imageId` preservado en export/import para referencias `@img:` válidas.
- **P3:** Título automático: solo texto, sin imágenes al modelo de título.
- **P4:** `detail: 'auto'` en `image_url` hacia OpenAI.

### Alcance IN / OUT v1

| **IN** | **OUT** |
|--------|---------|
| Múltiples imágenes por mensaje user | Audio, PDF, vídeo, archivos genéricos |
| Visión LLM (multimodal) | Imágenes generadas por asistente |
| Miniaturas + lightbox | Edición/recorte de imágenes |
| Draft con preview y X | Draft de imágenes entre sesiones |
| Referencias `@img:{id}` + id UUID | Markdown `![](...)` en content |
| Persist + export con base64 | Compresión/redimensionado agresivo (salvo validación tamaño) |
| File + paste | Arrastrar al input (salvo que paste cubra el caso) |
| Ramificación coherente con texto actual | Ramificar desde miniatura de imagen |

## Criterios de éxito

- El usuario adjunta hasta 5 imágenes (archivo o pegar), las ve como miniaturas en el input y puede quitarlas con X antes de enviar.
- Puede enviar mensaje solo con imágenes o texto + imágenes; el asistente recibe contenido multimodal y responde en consecuencia.
- En el historial, miniaturas visibles; clic abre vista ampliada.
- Imágenes persisten al recargar y en export/import.
- Al bifurcar desde texto en un mensaje con imágenes, la rama hija hereda texto truncado e **imágenes completas** del mensaje ancla.
- Referencias `@img:{id}` vinculan texto e imágenes dentro del mismo mensaje.

## Notas de cierre

Alineación cerrada tras una ronda de preguntas y respuestas explícitas del usuario. Supuestos de tokens `@img:`, filtrado LLM y ramificación atómica de imágenes validados por expertos negocio y TI en ronda 2.

## Decisión de continuar

Usuario confirmó invocación de coordinador-implementacion (2025-06-06).
