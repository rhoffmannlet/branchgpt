# Resumen — req-20250606-00003

**Estado:** aprobado  
**Título:** Adjuntos de imagen múltiples en mensajes de usuario

## Qué se pidió

- Cargar varias imágenes desde dispositivo en mensajes user.
- Enviar al asistente vía API multimodal; miniaturas + lightbox en chat.

## Qué se hizo

- Modelo `MessageImage`, draft volátil, tokens `@img:{uuid}`, `buildUserContentParts`, ramificación R3 con imágenes completas del ancla.
- Persistencia Dexie y export/import `schemaVersion: 2`.

## Cómo quedó

- Usuario adjunta imágenes antes de enviar; el LLM las ve en contexto; ramificar conserva imágenes del mensaje ancla. 74 tests OK.

## Relacionado

- req-20250606-00001, req-20250606-00002

## Notas para siguientes reqs

- Imágenes user ya son ciudadanas de primera clase en persistencia y contexto LLM.
- Ramificación: texto del ancla puede truncarse; imágenes del ancla se copian completas (R3).
