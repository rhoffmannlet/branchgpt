# Resumen — req-20250606-00004

**Estado:** aprobado  
**Título:** Modo «Crear imagen» con OpenAI Images

## Qué se pidió

- Selector Chat / Crear imagen en la misma UI de chat.
- Generar imágenes vía API OpenAI (`gpt-image-2`) usando historial de rama + mensaje + adjuntos; no el chat multimodal.

## Qué se hizo

- `chatMode` volátil, `useImageGen`, cliente `openaiImages` (generations/edits), respuesta assistant con imagen + caption.
- Imágenes assistant en contexto multimodal del modo Chat; persistencia y export sin regresión.

## Cómo quedó

- Usuario alterna modos por nodo; en Crear imagen obtiene 1 imagen + texto; iteración con refs y adjuntos (C7). 111 tests OK; T33–T34 solo manual.

## Relacionado

- req-20250606-00003 (adjuntos user, lightbox, schema v2)

## Notas para siguientes reqs

- `chatMode` no persiste entre recargas (volátil por sesión/nodo activo).
- Modo Chat no genera imágenes; modo Crear imagen no usa completions de chat para generar.
- API key compartida entre chat e imágenes; caption assistant puede truncarse (POC).
