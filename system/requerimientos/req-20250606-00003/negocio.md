# Resumen de negocio — req-20250606-00003

## Objetivo de negocio

Ampliar el chat de BranchGPT para que el usuario pueda **adjuntar múltiples imágenes** en sus mensajes y que el asistente las **perciba vía visión**, reforzando el chat como espacio de trabajo **visual** (screenshots, diagramas, comparaciones) sin abandonar el foco del producto en **ramas y contexto por rama**. Complementa deliberadamente el OUT multimodal del MVP (req-20250606-00001) con una iteración acotada y coherente con la ramificación existente.

## Alineación con base de negocio

| Principio (`base.md`) | Cómo se cumple en este req |
|------------------------|----------------------------|
| Contexto por rama | Al bifurcar, la rama hija hereda texto truncado del mensaje ancla pero **todas** sus imágenes (unidad atómica); no arrastra contexto de ramas hermanas. |
| Dos vistas: chat (trabajo) y grafo (orientación) | Las imágenes viven en el **chat** (input y burbujas); el **grafo** no muestra previews de imagen en v1. |
| Nodo = unidad de conversación | Las imágenes pertenecen a **turnos** dentro del nodo; el título automático del nodo sigue basándose solo en **texto**. |
| Chat lineal funcional + API LLM | Se extiende el envío a **multimodal** (texto + visión); respuesta del asistente en texto/markdown. |
| Persistencia local | Imágenes en IndexedDB y en export/import JSON con `dataUrl` embebido. |
| Usuario: desarrollador / uso personal | Mismos límites POC; riesgos de export pesado y coste API visión **aceptados** para uso personal. |
| Fuera de alcance POC (backend, auth, sync) | Confirmado: sin backend ni sync; todo en cliente. |

## Decisiones de dominio

### Imágenes y mensajes (I1–I8)

1. **Solo usuario adjunta** (I1): mensajes `assistant` no llevan imágenes adjuntas ni generan imágenes en v1.
2. **Límites explícitos** (I2): máximo **5** imágenes por mensaje, **5 MB** cada una; formatos **JPEG, PNG, WebP, GIF** validados en cliente.
3. **Texto opcional** (I3): un mensaje puede enviarse **solo con imágenes** si hay al menos una imagen válida.
4. **Modelo de dato de imagen** (I4): cada adjunto tiene `id` (UUID), `name` (filename) y `dataUrl` (base64).
5. **Referencias con tokens** (I5): el texto usa `@img:{id}`; la UI **inserta** el token al adjuntar o al clic en miniatura — el usuario no escribe UUIDs.
6. **Orden sin tokens** (I6): si no hay `@img:` en el texto, el LLM recibe **todas** las imágenes en orden del array.
7. **Orden con tokens** (I7): si hay `@img:`, el orden al LLM sigue la **secuencia de aparición** en el texto.
8. **Inmutabilidad post-envío** (I8): imágenes en burbuja son solo lectura; eliminar el turno elimina sus imágenes.

### Borrador y UI (U1–U5)

9. **Preview en input** (U1): miniaturas en el draft con botón **X** por imagen antes de enviar.
10. **Coherencia texto–draft** (U2): quitar imagen del draft elimina sus tokens `@img:{id}` del textarea.
11. **Historial visual** (U3): miniaturas en burbujas enviadas; clic abre **lightbox** (cierre: clic fuera / ESC).
12. **Dos vías de carga** (U4): selector de archivos **multiple** y **pegar** desde portapapeles.
13. **Condición de envío** (U5): enviar permitido con **texto o imágenes** (o ambos).
14. **Draft volátil**: imágenes en borrador **no** persisten al cambiar de nodo ni entre sesiones.

### Ramificación (R1–R3)

15. **Misma UX de rama** (R1): ramificar sigue siendo **selección de texto** en burbuja (`BranchPoint` sin cambio de paradigma).
16. **Imágenes no son ancla** (R2): no se puede ramificar desde una miniatura de imagen en v1.
17. **Imágenes atómicas en rama hija** (R3): en el mensaje ancla del contexto hijo, el texto se **trunca** por offset y las **imágenes van completas** — todas las de `images[]` de ese mensaje, independientemente del punto de corte del texto («línea completa»).

### Persistencia y API (P1–P4)

18. **Persistencia completa** (P1): grafo en Dexie y export JSON incluyen `dataUrl` embebido.
19. **Identidad estable** (P2): UUID de imagen preservado en export/import para que `@img:{id}` siga válido.
20. **Título sin visión** (P3): generación de título de nodo usa **solo texto** de últimos turnos.
21. **Detalle de imagen en API** (P4): `detail: 'auto'` en partes `image_url` hacia el proveedor.

### Alcance IN / OUT (v1)

22. **IN:** múltiples imágenes user, visión LLM, miniaturas + lightbox, draft con X, tokens `@img:{id}`, persist + export base64, file + paste, ramificación coherente con texto actual.
23. **OUT:** audio/PDF/vídeo/archivos genéricos, imágenes del asistente, edición/recorte, draft persistente, Markdown `![](...)`, compresión agresiva, drag & drop (salvo paste), ramificar desde miniatura, imágenes en nodos del grafo.

## Impacto en el producto

### Flujos de usuario nuevos o modificados

1. **Adjuntar y enviar:** el usuario selecciona o pega hasta 5 imágenes → ve miniaturas en el input → puede quitar con X (y se limpian tokens) → envía solo imágenes, solo texto o ambos → el asistente recibe contenido multimodal y responde en texto.
2. **Referenciar imágenes en el texto:** al adjuntar, la UI inserta `@img:{uuid}`; el usuario puede ordenar o mezclar referencias en el mensaje; el LLM recibe imágenes según reglas I6/I7.
3. **Revisar historial:** en burbujas user, miniaturas visibles; clic abre lightbox para inspección detallada.
4. **Ramificar con imágenes:** el usuario selecciona texto en un mensaje que también tiene imágenes → la rama hija conserva el fragmento de texto hasta el offset y **todas** las imágenes de ese mensaje en su contexto.
5. **Persistir y compartir:** recarga de página mantiene imágenes; export/import JSON porta el grafo con imágenes y referencias `@img:` intactas.
6. **Cambiar de nodo:** el draft de imágenes se descarta; el historial del nodo destino se muestra sin arrastrar borradores de otro nodo.

### Experiencia diferencial reforzada

- El chat pasa de ser solo textual a soportar **trabajo visual** alineado con exploración de ideas ramificadas (p. ej. comparar capturas en una rama vs. otra).
- Los tokens `@img:{id}` vinculan **prosa y adjuntos** dentro del mismo turno sin obligar al usuario a gestionar IDs manualmente.
- La regla de ramificación **texto truncado + imágenes completas** evita ramas «ciegas» que pierden contexto visual del mensaje ancla.

### Límites conscientes

- Sin imágenes en el grafo, sin edición post-envío, sin otros tipos de archivo: acotado para una iteración POC sobre el stack actual.
- Export JSON puede ser **pesado**; coste de API **visión** asumido para uso personal — sin optimización de compresión agresiva en v1.
- Requerimiento **independiente** que extiende el MVP sin redefinir el modelo de ramas ni la vista grafo.

## Preguntas abiertas

- Ninguna de negocio; alineación cerrada tras ronda de preguntas y validación experto negocio + TI (ronda 2). Pendientes de detalle técnico en paso TI (`MessageImage`, `buildLlmContext`, `schemaVersion`, componentes UI).
