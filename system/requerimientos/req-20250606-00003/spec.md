# Especificación — req-20250606-00003

## Problema

El MVP de BranchGPT (req-20250606-00001) limita los mensajes del chat a **texto plano**. El usuario no puede adjuntar **imágenes** (screenshots, diagramas, comparaciones visuales) ni enviarlas al asistente vía **API multimodal** (visión). Sin soporte de imágenes, el chat no cubre flujos de trabajo visuales habituales en un espacio de exploración ramificada. Este requerimiento añade **adjuntos de imagen múltiples** en mensajes de usuario, con preview, persistencia, export y comportamiento coherente con la **ramificación** existente.

## Usuarios / contexto

- **Usuario objetivo:** desarrollador o uso personal local (mismo POC que req-20250606-00001).
- **Contexto de uso:** conversaciones donde el usuario comparte material visual (capturas, esquemas, referencias) y espera que el asistente lo **vea** y responda en consecuencia; ramificación desde texto en mensajes que también llevan imágenes.
- **Entorno:** aplicación frontend local en el navegador; sin roles, multi-usuario ni backend.
- **Modelo mental:** el chat sigue siendo el espacio de trabajo; las imágenes son parte del turno de usuario, no del grafo ni del asistente (que responde en texto/markdown).

## Alcance

### Adjuntos y validación

- Solo mensajes con rol **`user`** pueden llevar imágenes adjuntas.
- Formatos admitidos: **JPEG, PNG, WebP, GIF** (validación MIME en cliente).
- Límites: hasta **5 imágenes** por mensaje; **5 MB** máximo por imagen.
- Carga desde **selector de archivos** (`multiple`) y **portapapeles** (pegar imagen).
- El mensaje puede enviarse **solo con imágenes** (texto opcional si hay ≥1 imagen válida).
- Cada imagen almacena: **`id`** (UUID interno), **`name`** (nombre de archivo) y **`dataUrl`** (base64).
- Post-envío: imágenes en **solo lectura** en la burbuja; eliminar el turno elimina sus imágenes asociadas.

### Referencias texto ↔ imagen (`@img` tokens)

- El texto del mensaje puede referenciar imágenes con tokens **`@img:{id}`** (donde `{id}` es el UUID de la imagen).
- La inserción del token es **automática desde la UI** al adjuntar o al hacer clic en miniatura del draft; el usuario **no** teclea UUIDs manualmente.
- **Sin tokens** `@img:` en el texto → al enviar al LLM se incluyen **todas** las imágenes del mensaje en **orden del array**.
- **Con tokens** `@img:` → el orden de envío al LLM sigue la **aparición de los tokens** en el texto.
- No se usa sintaxis Markdown `![](...)` en `content` para referenciar imágenes en v1.

### Borrador (draft)

- Antes de enviar, las imágenes del draft se muestran como **miniaturas** en el área de input (`MessageInput`).
- Cada miniatura tiene botón **X** para quitar la imagen del draft.
- Al quitar una imagen del draft, se eliminan también del textarea todos los tokens **`@img:{id}`** correspondientes a esa imagen.
- El botón **Enviar** está habilitado si hay **texto no vacío** **o** **≥1 imagen** válida en el draft.
- El draft de imágenes **no persiste** entre sesiones ni al cambiar de nodo activo.

### Historial y visualización

- En burbujas de mensajes enviados (rol user): **miniaturas** de las imágenes adjuntas.
- **Clic** en miniatura abre **vista ampliada** (lightbox modal).
- Lightbox: cierre con **clic fuera** del contenido o tecla **ESC**.

### API multimodal (asistente)

- Las imágenes del mensaje de usuario se envían al asistente vía **API multimodal** (visión); sin este envío la feature no cumple su propósito.
- El asistente sigue respondiendo en **texto/markdown**; no genera imágenes en v1.
- Parámetro `detail: 'auto'` en las partes `image_url` hacia el proveedor (OpenAI).
- Si la API rechaza el contenido multimodal, el usuario recibe un **mensaje de error claro**.

### Ramificación

- Sin cambio en la UX de ramificar: el usuario selecciona **texto** en una burbuja y crea rama (mecanismo `BranchPoint` actual).
- Las **imágenes no son seleccionables** como ancla de rama en v1.
- En el contexto de la **rama hija**, para el mensaje ancla:
  - el **texto** se trunca según el offset de selección (`slice(0, endOffset)`);
  - las **imágenes** del mensaje ancla van **completas** (unidad atómica, «línea completa»): **todas** las entradas de `images[]` de ese mensaje entran en el contexto hijo.

### Persistencia y export/import

- Las imágenes se persisten en **IndexedDB** (Dexie) junto al grafo de conversación.
- **Export/import JSON** incluye las imágenes con **`dataUrl` embebido** (base64 completo).
- El **`id`** (UUID) de cada imagen se preserva en export/import para que las referencias `@img:{id}` sigan siendo válidas tras importar.
- Migración de esquema: `schemaVersion` 2 o campo opcional con migración suave desde v1.

### Comportamiento preservado del MVP

- Sin regresión en chat lineal, grafo, navegación nodo ↔ chat, ramificación por texto, generación de título de nodo (solo texto), export/import general y demás flujos de req-20250606-00001 salvo las extensiones documentadas aquí.

### Generación de título de nodo

- El título automático del nodo **ignora imágenes**; solo considera texto de los últimos turnos.

## Fuera de alcance

- Audio, PDF, vídeo y archivos genéricos no imagen.
- Imágenes **generadas por el asistente** en la respuesta.
- **Edición o recorte** de imágenes post-adjunto o post-envío.
- **Draft de imágenes** persistente entre sesiones o al cambiar de nodo.
- Sintaxis Markdown **`![](...)`** en `content` para referencias de imagen.
- **Compresión o redimensionado agresivo** más allá de la validación de tamaño en cliente.
- **Arrastrar y soltar** (drag & drop) al input en v1 (salvo que el pegado desde portapapeles cubra el caso de uso).
- **Ramificar desde miniatura** de imagen (solo selección de texto).
- Imágenes en **nodos del grafo** (vista React Flow).
- Backend, autenticación, multi-usuario, sync multi-dispositivo.

## Criterios de aceptación

### Carga y validación de imágenes

- [ ] El usuario puede adjuntar imágenes desde **selector de archivos** con selección **múltiple**.
- [ ] El usuario puede **pegar** una imagen desde el **portapapeles** en el área de input.
- [ ] Solo se aceptan formatos **JPEG, PNG, WebP y GIF**; otros tipos se rechazan con feedback claro al usuario.
- [ ] No se permite adjuntar más de **5 imágenes** por mensaje (incluidas las ya en draft).
- [ ] No se permite adjuntar una imagen que supere **5 MB**; se informa al usuario.
- [ ] Solo los mensajes de rol **user** pueden contener imágenes; las respuestas del asistente no muestran adjuntos de imagen del usuario ni generan imágenes.

### Borrador (draft)

- [ ] Las imágenes en draft se muestran como **miniaturas** en el input **antes** de enviar.
- [ ] Cada miniatura del draft tiene botón **X** que quita la imagen del draft.
- [ ] Al quitar una imagen del draft con X, desaparecen del textarea los tokens **`@img:{id}`** asociados a esa imagen.
- [ ] El botón **Enviar** está habilitado con **solo imágenes** (sin texto), con **solo texto** o con **ambos**.
- [ ] Al cambiar de nodo activo o recargar la página, el **draft de imágenes no persiste** (solo el historial enviado).

### Envío y tokens `@img`

- [ ] Al adjuntar o al hacer clic en miniatura del draft, la UI inserta automáticamente tokens **`@img:{uuid}`** en el texto (sin requerir teclear el UUID).
- [ ] Un mensaje enviado **solo con imágenes** (sin texto) es aceptado y procesado.
- [ ] Si el texto **no contiene** tokens `@img:`, el LLM recibe **todas** las imágenes del mensaje en **orden del array**.
- [ ] Si el texto **contiene** tokens `@img:`, el LLM recibe las imágenes en el **orden de aparición** de los tokens en el texto.
- [ ] Tras enviar, las imágenes en la burbuja son **solo lectura** (no editables ni eliminables individualmente sin borrar el turno).

### API multimodal

- [ ] Los mensajes de usuario con imágenes se envían al modelo con partes **texto** + **`image_url`** (visión).
- [ ] Las partes `image_url` usan `detail: 'auto'`.
- [ ] El asistente puede responder de forma coherente al contenido visual (respuesta en texto/markdown).
- [ ] Si la API rechaza la petición multimodal, el usuario ve un **error claro** (no fallo silencioso).

### Historial y lightbox

- [ ] En mensajes user enviados, las imágenes se muestran como **miniaturas** en la burbuja.
- [ ] **Clic** en una miniatura abre un **lightbox** con la imagen ampliada.
- [ ] El lightbox se cierra con **clic fuera** del contenido o tecla **ESC**.

### Ramificación

- [ ] Ramificar sigue requiriendo **selección de texto** en la burbuja; no hay flujo para ramificar desde una miniatura de imagen.
- [ ] En una rama hija creada desde un mensaje user con imágenes, el contexto del mensaje ancla incluye **texto truncado** hasta el offset de selección.
- [ ] En esa misma rama hija, el contexto del mensaje ancla incluye **todas** las imágenes del mensaje ancla (ninguna imagen omitida por el truncado de texto).
- [ ] El comportamiento de ramificación sin imágenes en el mensaje ancla no regresa respecto a req-20250606-00001.

### Persistencia y export/import

- [ ] Tras **recargar** el navegador, las imágenes de mensajes enviados siguen visibles en sus burbujas.
- [ ] **Export JSON** incluye las imágenes con **`dataUrl`** completo embebido.
- [ ] **Import JSON** restaura las imágenes y sus **UUID**; los tokens `@img:{id}` en el texto siguen resolviendo a la imagen correcta.
- [ ] Grafos guardados en **schemaVersion** 1 migran sin pérdida de datos de conversación (imágenes opcionales en mensajes nuevos).

### Título de nodo y grafo

- [ ] La generación automática de **título de nodo** usa solo **texto** de turnos recientes; no envía imágenes al modelo de título.
- [ ] Los **nodos del grafo** no muestran miniaturas ni previews de imágenes en v1.

### No regresión

- [ ] Chat lineal, navegación grafo ↔ chat, export/import general, persistencia de conversación y ramificación por texto sin imágenes funcionan como en req-20250606-00001.

## Dependencias

| Dependencia | Descripción |
|-------------|-------------|
| req-20250606-00001 | MVP core: chat, grafo, `Message`, ramificación (`BranchPoint`), Dexie, export/import, llamadas OpenAI streaming. |
| req-20250606-00002 | Layout y UI refinada; este req extiende `MessageInput` y burbujas de chat sobre esa base. |
| API OpenAI (o proveedor configurado) | Modelo de chat **multimodal** con soporte de visión; sin él la feature no es utilizable. |
| IndexedDB (Dexie) | Persistencia de `images[]` en mensajes del grafo. |
| Zustand (store/UI) | Estado de draft (`draftImages`); no persistido entre sesiones. |

## Riesgos y supuestos

| Tipo | ID | Descripción |
|------|-----|-------------|
| Supuesto | I1 | Solo rol `user` adjunta imágenes. |
| Supuesto | I2 | Hasta 5 imágenes, 5 MB c/u; MIME validado en cliente. |
| Supuesto | I3 | Texto opcional si hay ≥1 imagen válida. |
| Supuesto | I4 | Cada imagen: `id` (UUID), `name`, `dataUrl` (base64). |
| Supuesto | I5 | Token `@img:{id}` en `content`; inserción automática desde UI. |
| Supuesto | I6 | Sin tokens `@img:` → todas las imágenes en orden del array al LLM. |
| Supuesto | I7 | Con tokens → orden al LLM según aparición en el texto. |
| Supuesto | I8 | Post-envío: imágenes solo lectura; borrar turno elimina sus imágenes. |
| Supuesto | U1 | Miniaturas en `MessageInput` con botón X por imagen en draft. |
| Supuesto | U2 | Quitar imagen del draft elimina su `@img:{id}` del textarea. |
| Supuesto | U3 | Miniaturas en burbujas enviadas; clic abre lightbox. |
| Supuesto | U4 | File picker `multiple` + paste desde portapapeles. |
| Supuesto | U5 | Enviar habilitado con texto **o** ≥1 imagen en draft. |
| Supuesto | R1 | UX de ramificar sin cambio: selección de texto en burbuja. |
| Supuesto | R2 | Imágenes no seleccionables como ancla de rama en v1. |
| Supuesto | R3 | Rama hija: texto `slice(0, endOffset)` + **todas** las `images[]` del mensaje ancla. |
| Supuesto | P1 | Imágenes en Dexie y export JSON con `dataUrl` completo. |
| Supuesto | P2 | `imageId` (UUID) preservado en export/import. |
| Supuesto | P3 | Título automático: solo texto, sin imágenes al modelo de título. |
| Supuesto | P4 | `detail: 'auto'` en `image_url` hacia OpenAI. |
| Riesgo | — | **JSON/export pesado** por base64 embebido: aceptado en POC de uso personal. |
| Riesgo | — | **Coste API visión:** aceptable para uso personal; sin cuotas ni límites de producto en v1. |
| Riesgo | — | **Modelo no multimodal:** mitigado con error claro si la API rechaza. |
| Riesgo | — | **Inconsistencia tokens/imágenes:** mitigado con limpieza de `@img:{id}` al quitar del draft y preservación de UUID en export/import. |

## Preguntas abiertas

- Ninguna de negocio; alineación cerrada (`resuelto_con_usuario`). Detalles de implementación (estructura exacta de `MessageImage`, componente lightbox, tests) corresponden al paso TI y desarrollo.
