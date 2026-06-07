# Resumen QA — req-20250606-00005

## Estado

aprobado_qa

## Tests creados / actualizados

| Test | Archivo | Descripción |
|------|---------|-------------|
| T35 | `src/lib/persistence/migrate.test.ts` | Migración `active` → UUID; payload intacto; registro `active` eliminado |
| T36 | `src/lib/persistence/repository.test.ts` | `listConversations` solo metadatos; orden `updatedAt` desc |
| T37 | `src/lib/persistence/repository.test.ts` | `save`+`load` preserva imágenes user y assistant |
| T38 | `src/lib/persistence/activeConversation.test.ts` | Roundtrip `lastActiveConversationId` en localStorage |
| T39 | `src/hooks/useConversationSession.test.ts` | `createNewChat`: guarda previa, nuevo grafo vacío, nuevo `activeId` |
| T40 | `src/hooks/useConversationSession.test.ts` | `switchConversation`: carga payload correcto |
| T41 | `src/hooks/usePersistence.test.ts` | Switch rápido: debounce no escribe en id anterior |
| T42 | `src/lib/persistence/conversationTitle.test.ts` | P3: raíz IA → primer user ~40 chars → fallback fecha |
| T43 | `src/lib/persistence/repository.test.ts` | `renameConversation` actualiza title + updatedAt sin tocar payload |
| T44 | `src/lib/persistence/repository.test.ts` | `deleteConversation` no afecta otras entradas |
| T45 | `src/hooks/useConversationSession.test.ts` | Borrar activa → más reciente; sin otras → nueva vacía |
| T46 | `src/components/layout/ConversationDrawer.test.tsx` | Lista títulos/fechas; ítem activo marcado (`.is-active`) |
| T47 | `src/components/layout/ConversationDrawer.test.tsx` | `isStreamingBlocked`: Nuevo chat, selección, borrar, renombrar deshabilitados |
| T48 | `src/hooks/useConversationSession.test.ts` | `importReplaceActive` reemplaza grafo en mismo id |
| T49 | `src/hooks/useConversationSession.test.ts` | `importAsNew` crea UUID, título derivado, aparece en lista |
| T50 | `src/hooks/useConversationSession.test.ts` | Tras switch: `chatMode='chat'`, drafts vacíos |
| T51 | `src/hooks/useConversationSession.test.ts` | Tras switch: `panelLayout` global sin cambio |
| T52 | `src/hooks/useConversationSession.test.ts` | Ramificar en A, switch B y vuelta: árbol A intacto |
| — | `src/hooks/useConversationSession.test.ts` | Extra: `createNewChat` no-op si `isStreaming` |
| T15/T31 | `src/lib/persistence/repository.test.ts` | Regresión adaptada a API multi-id (preexistente) |
| T30 | `src/lib/persistence/exportImport.test.ts` | Regresión export schema v2 (preexistente) |

## Ejecución

```bash
npm run test
```

## Resultados

| Test / suite | Resultado | Notas |
|--------------|-----------|-------|
| Suite completa | **135 pass / 0 fail** | 33 archivos; ~3.6 s |
| T35–T52 (nuevos) | pass | 23 casos nuevos aprox. |
| Regresión T15/T31/T30 | pass | Sin roturas por API v2 |

## Cobertura de criterios de aceptación

| Criterio (spec) | Cubierto | Evidencia |
|-----------------|----------|-----------|
| ≥2 conversaciones, alternar sin pérdida | parcial auto | T39, T40, T52; recarga: T53 manual |
| UUID + metadatos en IndexedDB | sí | T36, T37, create en session |
| Migración legacy `active` sin pérdida | sí | T35 |
| Recargar restaura última activa (G4) | parcial auto | T38; boot implícito en session; T53 manual |
| Nuevo chat: flush + grafo vacío (G1) | sí | T39 |
| Cargar historial: flush + grafo completo (G2) | sí | T40, T37 |
| Una conversación activa (P6) | sí | T39, T40, T45 |
| Drawer lateral con historial (U1) | sí | T46 |
| Lista título + fecha, orden reciente (U2, P4) | sí | T46, T36 |
| Renombrar conversación (U3) | parcial | T43 (persistencia); UI inline no automatizada |
| Borrar con confirmación (U4) | parcial | T44, T45; diálogo ConfirmDialog no automatizado |
| Borrar activa → siguiente o nueva (G5) | sí | T45, T45b |
| Indicador conversación actual (U5) | sí | T46 (`.is-active`) |
| Listado solo metadatos (P8 rendimiento) | sí | T36 |
| Bloqueo acciones si `isStreaming` (U6) | sí | T47, test no-op session |
| Export solo activa (I1) | sí | T30 regresión |
| Import diálogo reemplazar/nueva (I2) | no auto | Flujo en `AppLayout`; cubierto I3 por T48/T49 |
| Import como nueva (I3) | sí | T49 |
| Reset estado volátil V1 | sí | T50 |
| `panelLayout` global V2 | sí | T51 |
| Copy «Nueva rama» ≠ «Nuevo chat» (U7) | parcial | Hint en drawer (T46); sin test E2E copy grafo |
| Ramificación/adjuntos/imagen sin regresión | sí | T52 + suite graphStore/useImageGen |
| Título auto P3 | sí | T42 |

## Bugs encontrados

| ID | Severidad | Descripción | Estado |
|----|-----------|-------------|--------|
| — | — | Sin bugs bloqueantes en suite automatizada | — |

## Recomendaciones

- Ejecutar **T53–T54** manualmente (recarga navegador, ≥2 conversaciones con imágenes) antes de cerrar validación.
- Añadir test de componente para flujo import diálogo en `AppLayout` (I2) si se desea cobertura UI completa.
- Warnings `act(...)` en tests de hooks (boot async); no bloquean pero conviene envolver `waitForBoot` en `act` en iteración futura.
- Test opcional de renombrado inline en `ConversationListItem` (doble clic + blur).
