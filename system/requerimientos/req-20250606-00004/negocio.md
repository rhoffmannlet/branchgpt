# Resumen de negocio — req-20250606-00004

## Objetivo de negocio

Extender BranchGPT con un **modo «Crear imagen»** en el chat que convierte cada rama en un **espacio de trabajo visual**: el usuario describe o refina imágenes con el contexto completo del hilo, alterna con turnos de chat multimodal y bifurca variantes — sin salir del modelo de **contexto por rama**. Complementa req-20250606-00003 (adjuntos user + visión) y revierte explícitamente el OUT «imágenes generadas por asistente» **solo** cuando el usuario elige Crear imagen.

## Alineación con base de negocio

| Principio (`base.md`) | Cómo se cumple en este req |
|------------------------|----------------------------|
| Contexto por rama | La generación usa el **display path** de la rama activa (ancestros + mensajes del nodo); al ramificar, imágenes del mensaje ancla van completas a la hija — coherente con req-00003. |
| Dos vistas: chat (trabajo) y grafo (orientación) | El selector y la generación viven en la **vista chat**; el grafo no ofrece modo imagen en v1. |
| Nodo = unidad de conversación | Se pueden **mezclar** turnos chat e imagen en el **mismo nodo**; el título automático sigue basándose solo en **texto**. |
| Chat lineal funcional + API LLM | Modo **Chat** intacto; modo **Crear imagen** usa API de imágenes dedicada, no sustituye al LLM de chat. |
| Persistencia local | Imágenes assistant en IndexedDB y export/import JSON con `dataUrl`. |
| Usuario: desarrollador / uso personal | Coste y latencia de generación **aceptables** para uso personal; sin multi-usuario. |
| Fuera de alcance POC (backend, auth, sync) | Confirmado: generación desde cliente con API key local; sin backend propio. |

## Decisiones de dominio

### Modo y UI (M1–M4)

1. **Selector binario** (M1): «Chat» | «Crear imagen» en zona del input; default **Chat**.
2. **UI unificada** (M2): misma textarea, adjuntos y Enviar en ambos modos; hint/placeholder distinto en modo imagen.
3. **Persistencia de modo** (M3): el modo **queda seleccionado** hasta cambio manual; no resetea tras enviar.
4. **Alcance de sesión** (M4): modo en memoria/uiStore; **no** persiste entre recargas (como draft req-00003).
5. **Indicador previo al envío**: el usuario debe ver claramente qué modo está activo antes de enviar.
6. **Estado de carga**: etiqueta «Generando…» durante la generación (equivalente funcional a streaming en chat).

### Contexto y generación (C1–C8)

7. **Contexto completo** (C1): todo el hilo visible de la rama se serializa como si fuera un mensaje de chat, pero la llamada va a la API de **imágenes**, no a completions.
8. **Una imagen por envío** (C2): exactamente **1** imagen por respuesta assistant en modo Crear imagen.
9. **Generations vs edits** (C3): sin refs → `generations`; con refs (adjuntos, imágenes del hilo, última imagen assistant) → `edits`.
10. **Iteración implícita** (C4): sin adjunto en turno actual, la **última imagen generada** del hilo se usa como referencia automática.
11. **Límite de refs** (C5): máximo **16** imágenes de referencia (API); prioridad turno actual → más recientes del hilo.
12. **Parámetros fijos v1** (C6): `gpt-image-2`, 1024×1024, quality medium, n=1 — sin UI de parámetros.

### Respuesta assistant (A1–A4)

13. **Imagen + texto** (A1): cada turno de generación produce burbuja assistant con **imagen y texto** (no solo imagen).
14. **Modelo de dato** (A2): `images[]` en rol assistant con `id`, `name`, `dataUrl` — extiende el OUT de req-00003 solo en modo Crear imagen.
15. **Visualización** (A3): miniatura + lightbox reutilizando componentes de adjuntos user.

### Chat multimodal posterior (V1–V2)

16. **Visión en modo Chat** (V1): imágenes generadas entran al contexto del LLM cuando el usuario vuelve a modo Chat.
17. **Sin regresión** (V2): modo Chat sin seleccionar Crear imagen **no** genera imágenes; contrato req-00003 preservado.

### Adjuntos modo imagen (I1–I3)

18. **Paridad con req-00003** (I1): mismos límites (5 img, 5 MB, formatos), file + paste, tokens `@img:`.
19. **Referencias opcionales** (I2): no es obligatorio adjuntar; mensaje solo-imágenes válido como referencia.
20. **Complemento, no sustituto** (I3): adjuntos refuerzan la generación; la iteración textual sin adjunto sigue funcionando vía última imagen generada.

### Ramificación (R1–R3)

21. **Ancla en texto** (R1): ramificar solo desde texto seleccionable (user o assistant con texto).
22. **Imágenes atómicas** (R2): en rama hija, **todas** las `images[]` del mensaje ancla (user o assistant) van completas.
23. **Sin ancla en miniatura** (R3): no ramificar desde miniatura sola en v1.
24. **Paridad req-00003** (R4): mismas reglas que adjuntos user; aplica a mensajes assistant con imagen generada.

### Persistencia (P1–P3)

25. **Dexie + export** (P1): imágenes assistant persistidas localmente con `dataUrl`.
26. **Identidad estable** (P2): `imageId` preservado en export/import.
27. **Título sin visión** (P3): título de nodo solo con texto de mensajes.

### Alcance IN / OUT (v1)

28. **IN:** selector Chat/Crear imagen, API gpt-image-2 (generations + edits), contexto serializado desde grafo, 1 imagen + texto por turno, lightbox assistant, mezcla de modos en mismo nodo, imágenes assistant en contexto chat, persist + export, ramificación coherente req-00003, iteración sobre última imagen generada.
29. **OUT:** parámetros UI, chat completions para imagen, n>1, inpainting/máscaras, modo imagen en grafo, segundo proveedor, compresión post-generación, ramificar desde miniatura sola, resumen auxiliar de contexto vía chat (salvo truncado futuro).

## Impacto en el producto

### Flujos de usuario nuevos o modificados

1. **Elegir modo:** el usuario selecciona «Crear imagen» en el input → ve indicador claro y hint distinto → la UI de adjuntos y envío no cambia.
2. **Generar con contexto:** describe la imagen (con o sin adjuntos) → el sistema serializa el hilo de la rama → obtiene 1 imagen + texto del assistant → miniatura con lightbox.
3. **Iterar sin adjuntar:** «hazlo más oscuro» sin pegar imagen → la última imagen generada del hilo actúa como referencia automática.
4. **Mezclar modos:** turnos de chat y de imagen en el mismo nodo; el modo permanece hasta cambio manual.
5. **Volver a chat con visión:** tras generar, el usuario cambia a Chat → las imágenes generadas entran al contexto multimodal del LLM.
6. **Ramificar variantes:** selecciona texto en mensaje assistant con imagen → rama hija hereda texto truncado e imágenes completas del ancla.
7. **Persistir:** recarga y export/import conservan imágenes assistant con identidad estable.

### Experiencia diferencial reforzada

- BranchGPT pasa de **consumir** visión (req-00003) a **producir** imágenes dentro del mismo hilo ramificado.
- La rama se convierte en lienzo iterativo: describir → refinar → chatear sobre el resultado → bifurcar alternativas visuales.
- El selector explícito evita generaciones accidentales y preserva el contrato de chat puro en modo Chat.

### Límites conscientes

- Parámetros de generación fijos en v1; sin variaciones múltiples ni edición con máscaras.
- Calidad de resultado depende de serialización textual (la API no tiene historial nativo).
- Modo imagen solo en chat del nodo, no en grafo — acotado para POC.
- Coste API y peso de export asumidos para uso personal.

## Preguntas abiertas

- Ninguna bloqueante tras alineación cerrada (ronda 1 + supuestos documentados).
