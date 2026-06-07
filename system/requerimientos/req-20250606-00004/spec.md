# Especificación — req-20250606-00004

## Problema

BranchGPT (req-20250606-00003) permite **adjuntar imágenes** en mensajes de usuario y enviarlas al asistente vía **visión**, pero el asistente **no genera imágenes**. El usuario no puede describir o refinar visuales dentro del flujo de una rama (iterar con texto, bifurcar variantes, volver al chat con contexto visual). Este requerimiento añade un **modo «Crear imagen»** en el input del chat que usa la **API de generación de imágenes OpenAI** (`gpt-image-2`) con el **contexto completo de la rama** serializado, devolviendo **1 imagen + texto** por turno del asistente, con persistencia y ramificación coherente con req-00003.

## Usuarios / contexto

- **Usuario objetivo:** desarrollador o uso personal local (mismo POC que req-20250606-00001 y req-00003).
- **Contexto de uso:** exploración visual por rama — describir imágenes, refinar con instrucciones de texto («hazlo más oscuro»), mezclar turnos de chat y de generación en el mismo nodo, bifurcar variantes desde mensajes con imágenes generadas.
- **Entorno:** aplicación frontend local en el navegador; sin roles, multi-usuario ni backend.
- **Modelo mental:** el chat sigue siendo el espacio de trabajo; un **selector de modo** (Chat | Crear imagen) define si el envío va al LLM de chat o a la API de imágenes; la UI del input es **idéntica** en ambos modos.

## Alcance

### Selector de modo (M1–M4)

- Selector visible en la zona del input: **«Chat»** | **«Crear imagen»**; valor por defecto **Chat**.
- Indicador visual claro del modo activo **antes** de enviar.
- Misma UI de input en ambos modos: textarea, adjuntos, botón Enviar.
- **Placeholder o hint** distinto en modo imagen (ej. «Describe la imagen a generar…»).
- Mismo botón Enviar; etiqueta **«Generando…»** mientras procesa la generación (sin streaming real).
- El modo **permanece seleccionado** hasta que el usuario lo cambie manualmente; no vuelve automáticamente a Chat tras enviar.
- El modo persiste **en sesión** (memoria/uiStore); **no** entre recargas de página (alineado al draft volátil de req-00003).
- Se pueden **mezclar** turnos de chat y turnos de imagen en el **mismo nodo**.

### Generación de imagen (modo «Crear imagen»)

- Por cada envío en modo Crear imagen: exactamente **1 imagen** generada (`n=1`).
- La llamada va a la **API de imágenes OpenAI** con modelo **`gpt-image-2`** — **no** a chat completions.
- Se usa **todo el contexto de la rama** como si fuera un mensaje de chat: historial user + assistant (texto e imágenes generadas previas y adjuntos del hilo), serializado a `prompt` textual + imágenes de referencia.
- **Routing API:**
  - Sin imágenes de referencia en contexto → `POST /v1/images/generations`.
  - Con imágenes relevantes (adjuntos del turno actual y/o imágenes user/assistant del hilo) → `POST /v1/images/edits` (multipart).
- **Iteración sin adjuntar** en el turno actual (ej. «hazlo más oscuro»): usar automáticamente la **última imagen generada** del hilo como referencia (`edits`).
- Parámetros v1 **fijos** (config env, sin UI): modelo `gpt-image-2`, `size=1024x1024`, `quality=medium`, `n=1`; `response_format: b64_json` → `dataUrl` para persistencia.
- Variables de entorno documentadas: `VITE_OPENAI_IMAGE_MODEL=gpt-image-2`.

### Serialización de contexto (C1–C8)

- Turnos serializados con prefijos **`User:`** / **`Assistant:`**; imágenes anotadas como `[reference image #N]` / `[generated image #N]` alineadas con array de referencias.
- Incluir **todos** los turnos del display path (user + assistant texto + imágenes del hilo como refs o anotaciones).
- Turno actual: texto del usuario + adjuntos en draft; tokens `@img:` respetan orden (mismas reglas que req-00003).
- Bloque final en prompt: instrucción de generar/editar según la última petición del usuario.
- **`referenceImages`:** adjuntos del turno actual + imágenes user/assistant del hilo; prioridad turno actual → más recientes; máximo **16** (límite API).
- Sin adjunto en turno actual pero existe última imagen assistant → incluirla en refs (`edits`).

### Respuesta del asistente (A1–A4)

- Exactamente **1** imagen por turno assistant en modo Crear imagen.
- El mensaje assistant incluye **imagen + texto** (`content` con texto breve: prompt efectivo resumido, caption fijo «Imagen generada», o reflejo del texto del usuario — la implementación elige la opción más simple con accesibilidad).
- Campo `images[]` en mensaje **assistant** con `id`, `name`, `dataUrl`.
- Miniatura + **lightbox** (zoom) reutilizando `ImageThumbnail` / `ImageLightbox` — misma UX que adjuntos user.

### Adjuntos en modo imagen (I1–I3)

- **Mismas reglas** que req-20250606-00003 (I1–I8): hasta 5 imágenes, 5 MB, formatos JPEG/PNG/WebP/GIF, carga file + paste, tokens `@img:{id}`.
- Mensaje válido **solo con imágenes** de referencia (texto opcional).
- Las referencias son **opcionales**; no es obligatorio adjuntar para enviar en modo imagen.

### Chat multimodal posterior (V1–V2)

- Al volver a **modo Chat**, las imágenes generadas por el asistente **entran al contexto** del LLM multimodal (visión).
- `buildLlmContext` incluye imágenes de mensajes **assistant** generados (mismo tratamiento que imágenes user: partes multimodal).
- Orden de imágenes assistant en contexto: según orden del mensaje en el hilo.
- **Modo Chat sin «Crear imagen»** no genera imágenes — sin regresión del contrato req-00003.

### Ramificación (R1–R3)

- **Mismas reglas** que req-20250606-00003; aplica también a mensajes **assistant** con imagen generada.
- Ancla de rama solo en **texto** seleccionable (user o assistant con texto).
- En mensaje ancla truncado: **todas** las `images[]` del mensaje (user o assistant) van **completas** a la rama hija.
- Imágenes **no** seleccionables como ancla directa en v1.

### Persistencia (P1–P3)

- Imágenes assistant generadas en **IndexedDB** (Dexie) y **export/import JSON** con `dataUrl` embebido (formato v2).
- `imageId` preservado en export/import.
- Título automático de nodo: **solo texto** de mensajes, sin imágenes (coherente con req-00003).

### Comportamiento preservado

- Sin regresión en chat lineal, grafo, navegación nodo ↔ chat, adjuntos user (req-00003), export/import general y demás flujos salvo las extensiones documentadas aquí.
- Modo imagen disponible **solo en vista chat** del nodo activo — no en nodos del grafo.

## Fuera de alcance

- Parámetros avanzados en UI (`size`, `quality`, `n>1`, `thinking`, etc.).
- Chat completions o Responses API para generar imágenes.
- Más de **1** imagen por respuesta (`n>1` variaciones).
- Inpainting / máscaras en cliente.
- Modo imagen en la **vista grafo** (solo en chat del nodo).
- Segundo proveedor de imagen.
- Compresión automática post-generación.
- Ramificar desde **miniatura sola** (sin texto seleccionable).
- Llamada auxiliar de chat para resumir contexto (salvo truncado de prompt >32k chars en iteración futura).
- Orquestación opaca vía Responses API.

## Criterios de aceptación

- [ ] El usuario alterna entre **Chat** y **Crear imagen**; el modo activo es obvio y persiste hasta cambio manual.
- [ ] En **Crear imagen**, con texto y/o referencias, obtiene **1 imagen + texto** del asistente.
- [ ] La imagen se muestra en **miniatura** y se amplía con **lightbox** (misma UX que adjuntos user).
- [ ] El **historial de la rama** influye en la generación (serialización completa del display path).
- [ ] **Adjuntos** y límites iguales a req-00003 en modo imagen; **iteración sin adjunto** usa la última imagen generada del hilo.
- [ ] En **modo Chat** posterior, las imágenes generadas entran al **contexto multimodal** del LLM.
- [ ] **Persistencia** en recarga y **export/import** JSON con `dataUrl` e `imageId`.
- [ ] **Ramificación** coherente con req-00003 para mensajes con imágenes assistant.
- [ ] **Modo Chat** (sin seleccionar Crear imagen) **no** genera imágenes.

## Dependencias

| Dependencia | Rol |
|-------------|-----|
| **req-20250606-00003** | Adjuntos user, `MessageImage`, lightbox, tokens `@img:`, persistencia base, reglas de ramificación |
| **req-20250606-00001** (MVP) | Chat lineal, grafo, persistencia Dexie, export/import |
| **OpenAI Images API** | `POST /v1/images/generations`, `POST /v1/images/edits`; modelo `gpt-image-2`; límite 16 imágenes de referencia |
| **Stack frontend actual** | React, uiStore, `MessageBubble`, `MessageInput`, Dexie |

## Riesgos y supuestos

| Tipo | Descripción |
|------|-------------|
| Supuesto | Parámetros v1 fijos en env (`gpt-image-2`, 1024×1024, quality medium, n=1); sin UI de configuración. |
| Supuesto | Modo selector persiste en sesión pero no entre recargas (como draft req-00003). |
| Supuesto | Truncado de prompt si >32k chars: truncar turnos antiguos con aviso o error visible (POC). |
| Supuesto | GIF en adjuntos: convertir o excluir en modo imagen si la API no acepta GIF en `edits`. |
| Riesgo | Coste y latencia de generación de imágenes — aceptables para uso personal POC. |
| Riesgo | Export JSON más pesado al incluir imágenes assistant en base64. |
| Riesgo | La API de imágenes no acepta historial nativo; la calidad depende de la serialización textual + refs. |
| Riesgo | URLs de API expiran; se mitiga con `b64_json` → `dataUrl` local. |

## Preguntas abiertas

- Ninguna bloqueante; alineación cerrada con respuestas explícitas del usuario (ronda 1). Detalle de caption/texto del assistant (A2) delegado a implementación con criterio de accesibilidad.
