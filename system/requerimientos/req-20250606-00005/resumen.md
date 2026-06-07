# Resumen — req-20250606-00005

**Estado:** aprobado  
**Título:** Multi-conversación local con historial, drawer y autosave

## Qué se pidió

- Mantener **varios grafos independientes** (nuevo chat ≠ nueva rama) con alternancia sin pérdida tras recargar.
- **Drawer lateral** con historial (título editable, fecha), nuevo chat, borrado con confirmación.
- **Autosave** al cambiar de conversación; restaurar **última activa** al abrir la app.
- **Bloqueo** de cambio de chat durante streaming/generación de imagen.
- **Import** (reemplazar o nueva entrada) y **export** solo de la activa; migración transparente desde registro legacy `active`.

## Qué se hizo

- Persistencia **Dexie v2**: tabla `conversations` con UUID, metadatos y payload; migración `active` → historial.
- Hooks **`useConversationSession`** (boot, nuevo chat, switch, borrado, rename, import) y **`usePersistence`** refactorizado (flush/cancel anti-carrera).
- UI **ConversationDrawer** con lista ordenada por recientes, título en header, diálogo import y bloqueo por `isStreaming`.
- Suite **T35–T52** + regresión; **135 tests** pass.

## Cómo quedó

- El usuario abre el drawer (☰), crea chats, alterna entre conversaciones con autosave, renombra y borra con confirmación.
- Al recargar, el boot lee `lastActiveConversationId` y carga la última usada (fallback a más reciente o vacía).
- Ramificación, imágenes y modo Crear imagen funcionan **por conversación**; `panelLayout` sigue global.
- Sin búsqueda, sync ni límite de conversaciones (POC). Smoke manual T53–T54 recomendado pero no ejecutado en pipeline.

## Relacionado

- req-20250606-00001 (MVP grafo/persistencia), req-00002 (`panelLayout`), req-00003 (imágenes), req-00004 (`chatMode`/`isStreaming`)

## Notas para siguientes reqs

- **No reabrir** single-id `active` ni sidebar fijo; el modelo es multi-id + drawer overlay.
- Puntero activo: `localStorage` clave `branchgpt-last-active-conversation-id`.
- Deuda menor: tests UI import diálogo, renombrado inline, smoke recarga con imágenes.
