# Plan técnico — req-20250606-00005

## Resumen

Introducir **multi-conversación** elevando la capa de persistencia Dexie de un registro fijo `id: 'active'` a una tabla **`conversations`** multi-id (Dexie **v2**) con metadatos (`title`, `createdAt`, `updatedAt`) y puntero **`lastActiveConversationId`** en `localStorage`. Un hook **`useConversationSession`** orquesta el ciclo de vida (boot, nuevo chat, switch, borrado, renombrado) coordinando **`repository`** refactorizado y **`graphStore`** (`hydrate` / `initConversation`). **`usePersistence`** se refactoriza para guardar contra el id activo, exponer **flush/cancel** del debounce (~500 ms) y evitar carreras al cambiar de sesión. UI: **drawer lateral deslizable** (`ConversationDrawer`) con historial (solo metadatos), renombrado, borrado con confirmación e indicador de activa; acciones bloqueadas si `isStreaming`. **Import** ampliado con diálogo reemplazar vs nueva entrada; **Export** sin cambio conceptual (solo activa). Migración transparente v1→v2. Sin nuevas dependencias npm.

## Arquitectura / componentes

### Vista general (post-cambio)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  App                                                                        │
│  useConversationSession()  ──► activeId, list, switch/new/delete/rename    │
│  usePersistence(activeId, flushRef)  ──► debounced save por id activo       │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ AppLayout                                                             │  │
│  │  header: [☰ drawer] h1 | título activa | PanelLayout | Export | Import│  │
│  │  ConversationDrawer (overlay + panel izquierdo)                       │  │
│  │    [ Nuevo chat ]                                                     │  │
│  │    lista: título editable + updatedAt + borrar + indicador activa     │  │
│  │  GraphPanel | ChatPanel (sin cambio de dominio intra-conversación)    │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
         │                    │                         │
         ▼                    ▼                         ▼
  graphStore            repository                 localStorage
  hydrate/init          Dexie v2                   branchgpt-last-active-id
  getConversationState  list/load/save/delete
  isStreaming (U6)      deriveTitle (P3)
```

### Flujo de datos — boot (G4)

1. `App` monta → `useConversationSession` inicia `boot()`.
2. `db.open()` ejecuta migración Dexie v1→v2 si aplica (ver sección Migración).
3. Leer `lastActiveConversationId` de `localStorage` (clave `branchgpt-last-active-conversation-id`).
4. Si el id existe en Dexie → `loadConversation(id)` → `hydrate(payload)`; `activeId = id`.
5. Si no existe o fue borrado:
   - Si hay conversaciones → cargar la de **`updatedAt` más reciente**.
   - Si no hay ninguna → `createConversation(empty)` + `initConversation()`.
6. Persistir puntero actualizado en `localStorage`.
7. `usePersistence` empieza a observar `graphStore` solo cuando `hydrated && activeId`.

### Flujo — Nuevo chat (G1)

```
Usuario pulsa «Nuevo chat» (drawer, !isStreaming)
         │
         ▼
flushSave() — cancel timer + save inmediato de activa
         │  (payload + title derivado/actualizado + updatedAt)
         ▼
createConversation() — nuevo UUID, grafo vacío persistido
         │
         ▼
initConversation() — graphStore grafo raíz nuevo
         │
         ▼
activeId = nuevoId; actualizar localStorage; refreshList()
```

### Flujo — Cambiar de conversación (G2)

```
Usuario selecciona ítem historial (!isStreaming)
         │
         ▼
flushSave() de conversación activa actual
         │
         ▼
loadConversation(selectedId) → hydrate(payload)
         │
         ▼
activeId = selectedId; localStorage; refreshList()
         │  (V1: chatMode/drafts/titleGeneratedFor reseteados vía hydrate)
```

### Flujo — Autosave debounced (G3)

```
nodesById | activeNodeId cambian (hydrated)
         │
         ▼
clearTimeout(timer); timer = setTimeout(500ms)
         │
         ▼
saveConversation(activeId, getConversationState(), { title? })
         │  guard: si activeId !== saveTargetId al disparar → no-op
         ▼
Dexie put; updatedAt = Date.now(); title auto si aún placeholder
```

### Flujo — Borrado (G5, U4)

```
Usuario confirma borrar ítem
         │
         ├─ no es activa → deleteConversation(id); refreshList()
         │
         └─ es activa → delete → si quedan otras: switch a más reciente
                        si no: createConversation(empty) + initConversation()
```

### Módulos afectados

| Módulo | Cambio |
|--------|--------|
| `src/lib/persistence/db.ts` | Dexie **v2**; tipo `ConversationRecord` extendido; índice `updatedAt` |
| `src/lib/persistence/repository.ts` | API multi-id: `list`, `load`, `save`, `create`, `delete`, `rename`; eliminar `ACTIVE_ID` fijo |
| `src/lib/persistence/conversationTitle.ts` | **Nuevo** — `deriveConversationTitle(state, existingTitle?)` según P3 |
| `src/lib/persistence/activeConversation.ts` | **Nuevo** — get/set `lastActiveConversationId` en localStorage |
| `src/lib/persistence/migrate.ts` | **Nuevo** — lógica migración `active` → UUID (invocada en upgrade Dexie) |
| `src/hooks/useConversationSession.ts` | **Nuevo** — orquestación sesión (boot, new, switch, delete, rename, list) |
| `src/hooks/usePersistence.ts` | Refactor: recibe `activeId`, expone `flushSave`, guard anti-carrera, sync title |
| `src/App.tsx` | Componer `useConversationSession` + pasar `activeId`/`flushSave` a `usePersistence` |
| `src/components/layout/ConversationDrawer.tsx` | **Nuevo** — panel lateral, lista, acciones U1–U7 |
| `src/components/layout/ConversationListItem.tsx` | **Nuevo** — fila título editable, fecha, borrar, activa |
| `src/components/layout/AppLayout.tsx` | Toggle drawer, título activa en header, import diálogo I2 |
| `src/lib/persistence/exportImport.ts` | Sin cambio de schema export; posible helper `importAsNewConversation` |
| `src/lib/persistence/repository.test.ts` | Ampliar/reescribir para API v2 |
| `src/hooks/useConversationSession.test.ts` | **Nuevo** |
| `src/components/layout/ConversationDrawer.test.tsx` | **Nuevo** |
| `src/styles/index.css` | Estilos drawer, overlay, lista historial |

### Módulos sin cambio funcional de dominio

`graphStore` (ramificación, imágenes, `chatMode`, streaming), `buildLlmContext`, `useLlmChat`, `useImageGen`, `GraphPanel`, `ChatPanel`, `uiStore` (`panelLayout` global V2), `exportConversation` (sigue leyendo `getConversationState()`).

## Stack y dependencias

| Tecnología | Uso |
|------------|-----|
| Vite + React 19 + TypeScript | Sin cambios |
| Dexie 4 | Migración esquema v1→v2; índice `updatedAt` |
| Zustand (`graphStore`, `uiStore`) | Sesión activa **no** en graphStore; solo grafo volátil |
| Vitest + Testing Library | Tests T35–T52 (+ T53–T54 manual) |
| `generateId` (`src/lib/utils/id.ts`) | UUID conversaciones (P1) |
| `ConfirmDialog` existente | Borrado + import I2 |

**No se añaden** dependencias npm nuevas.

## Modelo de datos / estado

### Dexie v2 — tabla `conversations`

```typescript
/** Registro persistido en IndexedDB (Dexie v2) */
export interface ConversationRecord {
  id: string;              // UUID (P1); ya no 'active'
  title: string;           // editable; auto inicial P3 (P2)
  createdAt: number;       // epoch ms
  updatedAt: number;       // epoch ms; índice para orden P4
  payload: ConversationState;  // schemaVersion 2 sin cambio
}
```

**Definición stores Dexie:**

```typescript
// v1 (existente, solo lectura en upgrade)
this.version(1).stores({ conversations: 'id' });

// v2
this.version(2)
  .stores({ conversations: 'id, updatedAt' })
  .upgrade(async (tx) => {
    await migrateLegacyActiveRecord(tx);
  });
```

### Metadatos de listado (sin payload)

```typescript
export interface ConversationMeta {
  id: string;
  title: string;
  updatedAt: number;
}
```

`listConversations()` → `db.conversations.orderBy('updatedAt').reverse().toArray()` mapeando solo `{ id, title, updatedAt }` — **no** incluir `payload` (rendimiento con imágenes base64).

### Puntero de sesión activa

| Clave | Ubicación | Valor |
|-------|-----------|-------|
| `branchgpt-last-active-conversation-id` | `localStorage` | UUID string de conversación activa |

Helpers en `activeConversation.ts`: `getLastActiveConversationId()`, `setLastActiveConversationId(id)`.

**Decisión:** `localStorage` (no meta Dexie) para lectura síncrona en boot y coherencia con patrón `uiStore`/`settings`. Documentado como supuesto en alineación.

### API repository (refactor)

| Función | Descripción |
|---------|-------------|
| `listConversations(): Promise<ConversationMeta[]>` | Orden `updatedAt` desc; solo metadatos |
| `loadConversation(id: string): Promise<ConversationState \| null>` | Payload completo |
| `saveConversation(id, state, opts?: { title?: string }): Promise<void>` | Put registro; `updatedAt = Date.now()`; title: `opts.title` o derivar si placeholder |
| `createConversation(state: ConversationState, title?: string): Promise<string>` | Nuevo UUID + `createdAt`/`updatedAt`; retorna id |
| `deleteConversation(id: string): Promise<void>` | `db.conversations.delete(id)` |
| `renameConversation(id: string, title: string): Promise<void>` | Solo metadato `title` + `updatedAt` |
| `getConversationRecord(id: string): Promise<ConversationRecord \| undefined>` | Para tests y title sync |

**Eliminar:** `clearConversation()` con id fijo `active` (reemplazar por `deleteConversation` o helper test-only).

### Derivación de título (P3) — `conversationTitle.ts`

Orden de prioridad al guardar si `title` del registro es placeholder (`''`, `'Conversación nueva'`, o convención `isDefaultConversationTitle`):

1. **Nodo raíz:** si `nodesById[rootId].title` existe y **no** es el placeholder `'Raíz'` → usar ese título (título IA del raíz).
2. **Primer mensaje user:** buscar en orden BFS desde raíz el primer `message.role === 'user'` con `content.trim()` → `provisionalTitleFromText(content, 40)` (reutilizar util de `lib/llm/title.ts`).
3. **Fallback:** `` `Conversación nueva ${fechaCorta}` `` — `fechaCorta` = `toLocaleDateString('es', { day:'2-digit', month:'short' })` o ISO slice según consistencia UI.

El usuario puede **renombrar** en cualquier momento (`renameConversation`); tras renombrado manual, `deriveConversationTitle` **no** sobrescribe (flag o detectar título no-placeholder).

### Hook `useConversationSession`

```typescript
export interface UseConversationSessionResult {
  activeId: string | null;
  activeTitle: string;
  conversations: ConversationMeta[];
  isBootstrapping: boolean;
  isStreamingBlocked: boolean;  // graphStore.isStreaming

  createNewChat: () => Promise<void>;
  switchConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  importReplaceActive: (state: ConversationState) => Promise<void>;
  importAsNew: (state: ConversationState) => Promise<void>;
  refreshList: () => Promise<void>;
}
```

**Reglas internas:**

- Todas las mutaciones que cambian activa llaman `flushSave()` del persistence **antes**.
- Si `isStreaming` → early return / no-op (U6).
- `isBootstrapping` true hasta completar boot; `App` muestra loading (como hoy con `hydrated`).
- `activeTitle` derivado de lista o registro activo para U5.

### Refactor `usePersistence`

```typescript
export function usePersistence(
  activeConversationId: string | null,
): { flushSave: () => Promise<void> }
```

**Implementación:**

- `timerRef` + `targetIdRef` (id para el que está pendiente el save).
- `flushSave`: `clearTimeout`; si `activeConversationId` y `hydrated`, `await saveConversation(...)`.
- Effect autosave: dependencias `nodesById`, `activeNodeId`, `activeConversationId`, `hydrated`.
- Al cambiar `activeConversationId`: cancelar timer previo (no disparar save con id viejo).
- En callback del timer: comparar `targetIdRef === activeConversationId` antes de `saveConversation`.

**Composición en `App.tsx`:**

```typescript
const session = useConversationSession();
const { flushSave } = usePersistence(session.activeId);
// Pasar flushSave a session vía ref o inicializar session con flush inyectado
```

**Patrón recomendado:** `useConversationSession({ flushSave })` donde `flushSave` viene de `usePersistence`, o un `useRef` compartido registrado por persistence — evitar dependencia circular.

### Estado volátil al cambiar (V1–V2)

| Estado | Al switch / nuevo chat | Al recargar |
|--------|------------------------|-------------|
| `chatMode`, `draftInput`, `draftImages`, `titleGeneratedFor`, `isStreaming` | Reset vía `hydrate` / `initConversation` (ya implementado) | Reset en hydrate |
| `panelLayout`, `graphPanelWidth` | **Sin cambio** (`uiStore`, V2) | Persistido |

### Migración Dexie v1 → v2 (P5)

En `upgrade` de version 2:

1. `const legacy = await tx.table('conversations').get('active')`.
2. Si existe:
   - `id = generateId()`.
   - `title = deriveConversationTitle(legacy.payload)`.
   - `now = legacy.payload.updatedAt ?? Date.now()`.
   - `put({ id, title, createdAt: now, updatedAt: now, payload: legacy.payload })`.
   - `delete('active')`.
   - `setLastActiveConversationId(id)` (solo si no hay puntero previo válido).
3. Si no existe legacy: no-op (usuario nuevo o DB vacía).

**Idempotencia:** tras migración no debe quedar registro `id === 'active'`.

## Plan de implementación

### Fase 1 — Persistencia y migración

1. **`db.ts`:** Definir `ConversationRecord` v2; `version(2)` con stores e índice `updatedAt`; wire upgrade.
2. **`migrate.ts`:** Implementar `migrateLegacyActiveRecord(tx)` según P5.
3. **`conversationTitle.ts`:** `deriveConversationTitle`, `isDefaultConversationTitle`.
4. **`activeConversation.ts`:** helpers localStorage puntero.
5. **`repository.ts`:** Reescribir API multi-id (list, load, save, create, delete, rename); `save` sincroniza `updatedAt` y title auto.
6. **Tests:** T35–T38, T42 en `repository.test.ts`, `conversationTitle.test.ts`, `migrate.test.ts` (fake Dexie o `dexie-export-import` pattern existente).

### Fase 2 — Hooks de sesión y persistencia

7. **`usePersistence.ts`:** Refactor con `activeConversationId`, `flushSave`, guard anti-carrera.
8. **`useConversationSession.ts`:** Boot (G4), `createNewChat` (G1), `switchConversation` (G2), `deleteConversation` (G5), `renameConversation`, `importReplaceActive` / `importAsNew` (I2–I3).
9. **`App.tsx`:** Integrar hooks; loading mientras `isBootstrapping`; pasar props a `AppLayout`.
10. **Tests:** T39–T41, T45, T48–T50 en `useConversationSession.test.ts`, `usePersistence.test.ts`.

### Fase 3 — UI drawer e historial

11. **`ConversationDrawer.tsx`:** Overlay + panel izq.; botón cerrar; «Nuevo chat»; lista `ConversationListItem`; `disabled` si `isStreamingBlocked`.
12. **`ConversationListItem.tsx`:** Título (inline edit on blur/Enter), fecha formateada (`updatedAt`), icono borrar → `ConfirmDialog`, highlight si `id === activeId`.
13. **`AppLayout.tsx`:** Botón ☰ abre drawer; mostrar `activeTitle` en header (U5); mantener Export/Import/panelLayout.
14. **`index.css`:** Estilos drawer (transform slide, z-index sobre grafo, no colisionar con resize handle en split).
15. **Tests:** T43–T44, T46–T47 componentes.

### Fase 4 — Import / Export

16. **`AppLayout` import flow:** Tras `parseImportFile`, diálogo con dos acciones: «Reemplazar conversación activa» → `importReplaceActive`; «Guardar como nueva» → `importAsNew` (UUID, título «Importada» + fecha o derivado, activar opcionalmente — **activar por defecto** para feedback inmediato).
17. **Export:** Sin cambio; verificar regresión T30 sigue pasando.
18. **Tests:** T48–T49.

### Fase 5 — Integración y regresión

19. Ejecutar suite completa; corregir tests rotos por API repository (`repository.test.ts` T15/T31 adaptar a multi-id).
20. Verificar manualmente T53–T54 (reload, ≥2 conversaciones con imágenes).
21. Documentar en `desarrollador.md` archivos tocados.

### Orden de dependencias entre fases

```
Fase 1 (db/repository) → Fase 2 (hooks) → Fase 3 (UI) → Fase 4 (import)
                              ↓
                         Fase 5 (regresión)
```

## Tests planificados

Numeración continúa desde **T35** (último plan req-00004: T34). Tests existentes T15/T31 en `repository.test.ts` se **adaptan** a API v2 (no duplicar numeración).

| ID | Tipo | Archivo / ámbito | Descripción | Criterio relacionado |
|----|------|------------------|-------------|----------------------|
| T35 | unit | `migrate.test.ts` | Migración: registro `active` → entrada UUID con mismo payload; `active` eliminado | CA migración P5 |
| T36 | unit | `repository.test.ts` | `listConversations` retorna solo `id/title/updatedAt`; orden `updatedAt` desc | CA listado metadatos |
| T37 | unit | `repository.test.ts` | `save`+`load` por id preserva grafo con imágenes user y assistant | CA ≥2 conversaciones, regresión req-00003/00004 |
| T38 | unit | `activeConversation.test.ts` | Roundtrip `lastActiveConversationId` en localStorage | CA restaurar última activa G4 |
| T39 | unit | `useConversationSession.test.ts` | `createNewChat`: guarda previa, nueva vacía, nuevo `activeId` | CA Nuevo chat G1 |
| T40 | unit | `useConversationSession.test.ts` | `switchConversation`: carga payload correcto; activa distinta | CA cargar historial G2 |
| T41 | unit | `usePersistence.test.ts` | Tras switch rápido, save debounced **no** escribe en id anterior | CA flush/cancel G3 |
| T42 | unit | `conversationTitle.test.ts` | P3: raíz IA → primer user ~40 chars → fallback fecha | CA título auto P3 |
| T43 | unit | `repository.test.ts` | `renameConversation` actualiza solo title + updatedAt | CA renombrar U3 |
| T44 | unit | `repository.test.ts` | `deleteConversation` no afecta otras entradas | CA borrar U4 |
| T45 | unit | `useConversationSession.test.ts` | Borrar activa con otras restantes → switch a más reciente; sin otras → nueva vacía | CA borrar activa G5 |
| T46 | component | `ConversationDrawer.test.tsx` | Lista renderiza títulos y fechas; ítem activo marcado | CA drawer U1–U2, U5 |
| T47 | component | `ConversationDrawer.test.tsx` | Con `isStreaming=true`, Nuevo chat / ítems / borrar deshabilitados | CA bloqueo U6 |
| T48 | unit | `useConversationSession.test.ts` | `importReplaceActive` reemplaza grafo activo y persiste mismo id | CA import reemplazar I2 |
| T49 | unit | `useConversationSession.test.ts` | `importAsNew` crea registro UUID, título importado, aparece en lista | CA import nueva I3 |
| T50 | unit | `useConversationSession.test.ts` | Tras switch, `chatMode==='chat'`, drafts vacíos | CA estado volátil V1 |
| T51 | unit | `useConversationSession.test.ts` | Tras switch, `panelLayout` de uiStore sin cambio | CA panelLayout global V2 |
| T52 | unit | `graphStore.test.ts` o session | Ramificar en conv A, switch a B y vuelta a A: árbol A intacto | CA regresión ramificación |
| T53 | integration | manual QA | Recargar navegador restaura última conversación con imágenes | G4, criterios éxito |
| T54 | integration | manual QA | ≥2 conversaciones distintas; alternar y recargar sin pérdida | CA multi-conversación |

### Regresión explícita (suite existente)

| Tests previos | Acción |
|---------------|--------|
| T15, T31 (`repository.test.ts`) | Actualizar a `save/load` con id explícito |
| T30 (`exportImport.test.ts`) | Sin cambio esperado |
| T16 (`graphStore`) hydrate resetea chatMode | Sigue válido |
| T1–T5 (`uiStore`) | Sin cambio |

## Riesgos técnicos

| Riesgo | Mitigación |
|--------|------------|
| Carrera debounce al switch (G3) | `flushSave` + cancel timer + `targetIdRef` guard en `usePersistence` |
| Migración falla con DB corrupta | Upgrade en try/catch; log consola; fallback boot crea conversación vacía |
| Listado lento con payloads grandes | `listConversations` sin `payload`; solo metadatos |
| Save sobrescribe title manual | `isDefaultConversationTitle`; no re-derivar si usuario renombró |
| Drawer vs `panelLayout` split | Drawer overlay (`position: fixed`); no modifica grid `app-main` |
| Import como nueva activa grafo equivocado | `importAsNew` hace flush previo, luego hydrate del importado |
| Usuario con `localStorage` id obsoleto | Boot fallback a más reciente o nueva vacía (G4) |
| Confusión Nueva rama vs Nuevo chat | Copy U7 en drawer («Nuevo chat») vs controles grafo existentes («Nueva rama») |

## Referencias

- `system/ti/base.md` — stack POC
- `system/requerimientos/req-20250606-00005/alineacion.md` — decisiones P1–P8, G1–G5, U1–U7, I1–I3, V1–V2
- `system/requerimientos/req-20250606-00005/spec.md` — criterios de aceptación
- `system/requerimientos/req-20250606-00001/resumen.md` — MVP persistencia single-id base
- `system/requerimientos/req-20250606-00002/resumen.md` — `panelLayout` global
- `system/requerimientos/req-20250606-00003/resumen.md` — schema v2, imágenes en payload
- `system/requerimientos/req-20250606-00004/resumen.md` — `isStreaming`, `chatMode` volátil
- Código actual: `src/lib/persistence/db.ts`, `repository.ts`, `usePersistence.ts`, `graphStore.ts`, `AppLayout.tsx`
