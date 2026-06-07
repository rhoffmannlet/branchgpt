# Especificación — req-20250606-00005

## Problema

BranchGPT (req-20250606-00001 a req-00004) persiste **un único grafo** en IndexedDB (`id: 'active'`). Al abrir la app se carga ese grafo o se inicializa uno vacío. El usuario POC no puede mantener **varios experimentos independientes** (distintos prompts, ramas de producto, pruebas) ni **alternar** entre ellos tras recargar sin sobrescribir el trabajo anterior. Exportar/Importar JSON existe en el header pero no hay **lista ni gestión** de conversaciones. Este requerimiento introduce **multi-conversación**: crear nuevo chat (grafo raíz independiente), historial para cargar conversaciones guardadas y ciclo de vida de sesión con autosave — sin confundir «nuevo chat» con «nueva rama» intra-grafo.

## Usuarios / contexto

- **Usuario objetivo:** desarrollador o uso personal local (mismo POC que reqs anteriores).
- **Contexto de uso:** mantener varios grafos de conversación (experimentos, temas distintos), alternar entre ellos, renombrar y borrar entradas del historial, recargar la app y retomar la última conversación usada.
- **Entorno:** aplicación frontend local en el navegador; persistencia IndexedDB (Dexie); sin backend, sync ni multi-usuario.
- **Modelo mental:** cada **conversación** es un árbol completo con su propio historial de nodos; **ramificar** sigue siendo bifurcar **dentro** del mismo árbol; **nuevo chat** es un grafo raíz **independiente**.

## Alcance

### Distinción de dominio

- **Nueva rama:** bifurcación intra-grafo desde un mensaje (comportamiento existente, sin cambio conceptual).
- **Nuevo chat / Nueva conversación:** grafo completo distinto, persistido como unidad separada en el historial.
- Etiquetas de UI claras que distingan ambos conceptos (U7).

### Persistencia y modelo (P1–P8)

- **P1:** Identificador **UUID** por conversación (`generateId` existente en el proyecto).
- **P2:** Campo `title` a nivel de registro de conversación (no depender solo del nodo raíz «Raíz»).
- **P3:** Título auto inicial:
  - título del nodo raíz si existe (generado por IA),
  - si no, primeros ~40 caracteres del primer mensaje user,
  - si no, «Conversación nueva» + fecha corta.
- **P4:** `updatedAt` en registro raíz; sincronizar con cada guardado; lista ordenada **más reciente primero**.
- **P5:** Migración transparente: registro legacy `id: 'active'` → primera entrada del historial con UUID y título derivado; **sin pérdida de datos**.
- **P6:** Una sola conversación **activa** a la vez; sin pestañas paralelas.
- **P7:** Sin límite de conversaciones ni aviso de almacenamiento en v1 (POC).
- **P8:** Sin búsqueda ni filtros en historial v1.
- Listado de historial devuelve solo **metadatos** (`id`, `title`, `updatedAt`) sin hidratar payloads completos (rendimiento con imágenes base64).

### Ciclo de vida y guardado (G1–G5)

- **G1 — Nuevo chat:** flush autosave de la conversación activa → guardar en IndexedDB → `initConversation()` (grafo vacío).
- **G2 — Seleccionar del historial:** flush autosave de la activa → cargar payload de la seleccionada → `hydrate`.
- **G3:** Debounce existente (~500 ms) sigue activo; **flush/cancel explícito** en transiciones de conversación (evitar que un save tardío sobrescriba la conversación equivocada).
- **G4 — Recargar app:** leer puntero `lastActiveConversationId` → cargar esa conversación; si no existe o fue borrada, crear vacía o activar la **más reciente**.
- **G5 — Borrar conversación activa:** confirmación → eliminar de IndexedDB → crear nueva vacía o activar la siguiente más reciente.

### UI y UX (U1–U7)

- **U1:** **Drawer lateral deslizable** con acceso al historial y acción «Nuevo chat» (no sidebar fijo permanente).
- **U2:** Lista muestra **título** y **fecha de última modificación**.
- **U3:** Renombrado **editable** (inline o equivalente accesible: doble clic, icono editar, etc.).
- **U4:** Borrado por ítem con **diálogo de confirmación**.
- **U5:** Indicador de conversación actual (nombre o «Sin título») visible en header o drawer.
- **U6:** Botones/acciones de cambio de chat **deshabilitados** mientras `isStreaming === true` (incluye generación de imagen).
- **U7:** Copy claro: «Nueva rama» ≠ «Nuevo chat» / «Nueva conversación».

### Import / Export (I1–I3)

- **I1 — Exportar:** solo la conversación **activa** en memoria (mismo schema JSON v2 existente; sin export desde ítem del historial).
- **I2 — Importar:** diálogo «¿Reemplazar conversación activa o guardar como nueva en el historial?» (o equivalente).
- **I3 — Import como nueva:** asignar UUID, título derivado del JSON o «Importada» + fecha, añadir al historial y opcionalmente activarla.

### Estado volátil al cambiar de conversación (V1–V2)

- **V1:** `chatMode`, drafts, `titleGeneratedFor`, `isStreaming` y estado volátil asociado se **resetean** al cambiar de conversación (vía `hydrate` / `initConversation`).
- **V2:** `panelLayout` (req-20250606-00002) permanece **global** (preferencia UI del usuario), **no** por conversación.

### Comportamiento preservado

- Ramificación, contexto por rama, vista grafo y chat sin regresión **dentro** de cada conversación.
- Adjuntos de imagen user (req-20250606-00003), modo «Crear imagen» (req-20250606-00004), export/import schema v2 y demás flujos del MVP salvo las extensiones documentadas aquí.
- Import/Export manual del header sigue como escape hatch, integrado con el historial sin duplicar fuentes de verdad.

## Fuera de alcance

- Sync entre dispositivos / cuentas
- Búsqueda full-text en historial
- Carpetas, tags, duplicar conversación
- Sidebar fijo permanente (se usa drawer deslizable)
- Merge de dos grafos en uno
- Ramas que crucen conversaciones
- Export desde ítem del historial (solo conversación activa)
- Cuotas / retención automática de conversaciones
- Pestañas paralelas
- Límite de N conversaciones
- Compartir conversaciones
- Backend, auth, colaboración

## Criterios de aceptación

### Multi-conversación y persistencia

- [ ] El usuario mantiene **≥2 conversaciones** con grafos distintos y alterna entre ellas **sin perder datos** tras recargar la página.
- [ ] Cada conversación tiene **UUID** propio y metadatos `title`, `createdAt`, `updatedAt` en IndexedDB.
- [ ] La migración desde registro legacy `id: 'active'` crea la primera entrada del historial **sin pérdida** de datos para usuarios del MVP.
- [ ] Al recargar la app se restaura la **última conversación usada** (`lastActiveConversationId`); si no existe o fue borrada, se crea vacía o se activa la más reciente.

### Nuevo chat y carga desde historial

- [ ] **Nuevo chat** guarda automáticamente la conversación actual (flush + save) y abre un **grafo vacío**.
- [ ] **Cargar** otra conversación del historial persiste la activa (flush + save) y muestra el grafo seleccionado **completo** (nodos, mensajes, imágenes).
- [ ] Solo hay **una conversación activa** a la vez; no hay pestañas paralelas.

### Historial (drawer)

- [ ] Un **drawer lateral deslizable** expone «Nuevo chat» y la **lista de conversaciones**.
- [ ] La lista muestra **título** (editable) y **fecha de última modificación**, ordenada por **más reciente primero**.
- [ ] El usuario puede **renombrar** una conversación desde el drawer (mecanismo inline o equivalente accesible).
- [ ] El usuario puede **borrar** una conversación con **confirmación**; las demás no se corrompen.
- [ ] Si se borra la conversación activa, el sistema activa nueva vacía o la siguiente más reciente.
- [ ] Indicador visible de la **conversación actual** en header o drawer.
- [ ] El listado no hidrata payloads completos (solo metadatos) para mantener rendimiento.

### Bloqueo durante generación

- [ ] Mientras `isStreaming === true` (chat streaming o generación de imagen), las acciones de **Nuevo chat**, **carga de historial** y **borrado** están **deshabilitadas**.

### Import / Export

- [ ] **Exportar** produce JSON de la conversación **activa** únicamente (schema v2 sin regresión).
- [ ] **Importar** muestra diálogo: reemplazar activa **o** guardar como nueva en historial.
- [ ] Import como nueva: UUID nuevo, título derivado o «Importada» + fecha, entrada en historial y activación opcional.

### Estado volátil y preferencias globales

- [ ] Al cambiar de conversación se resetean `chatMode`, drafts, `titleGeneratedFor` y estado volátil asociado.
- [ ] `panelLayout` se conserva al cambiar de conversación (preferencia global del usuario).

### Dominio y regresión

- [ ] La UI distingue claramente **«Nueva rama»** de **«Nuevo chat»** / **«Nueva conversación»**.
- [ ] Ramificar, adjuntos user (req-00003) y modo Crear imagen (req-00004) funcionan **dentro** de cada conversación sin regresión.
- [ ] El título auto inicial sigue las reglas P3 (nodo raíz IA → primer mensaje user → fallback con fecha).

## Dependencias

| Dependencia | Rol |
|-------------|-----|
| **req-20250606-00001** (MVP) | Grafo, ramificación, persistencia Dexie base, export/import JSON |
| **req-20250606-00002** | `panelLayout` global; drawer no debe colisionar con modos split/graph-only/chat-only |
| **req-20250606-00003** | Imágenes user en persistencia schema v2; payloads pesados en historial |
| **req-20250606-00004** | `chatMode` volátil, `isStreaming` en generación de imagen; bloqueo U6 |
| **Dexie** | Migración v1→v2; tabla `conversations`; índice `updatedAt` |
| **Stack frontend actual** | `graphStore`, `usePersistence`, repository, React |

## Riesgos y supuestos

| Tipo | Descripción |
|------|-------------|
| Supuesto | Título auto inicial según P3; editable por el usuario en cualquier momento. |
| Supuesto | Sin límite de conversaciones ni aviso de almacenamiento en v1 (POC). |
| Supuesto | Import: diálogo reemplazar activa vs nueva entrada; export solo activa. |
| Supuesto | `panelLayout` permanece global, no por conversación (V2). |
| Supuesto | Puntero `lastActiveConversationId` en localStorage o meta Dexie. |
| Riesgo | Carreras de debounce al cambiar de conversación — mitigado con flush/cancel explícito (G3). |
| Riesgo | Historial lento con muchas conversaciones e imágenes base64 — mitigado listando solo metadatos. |
| Riesgo | Usuario confunde «nueva rama» con «nuevo chat» — mitigado con copy U7 y drawer separado del flujo de ramificación. |
| Riesgo | Borrado accidental — mitigado con confirmación U4. |

## Preguntas abiertas

- Ninguna bloqueante; alineación cerrada con respuestas explícitas del usuario (ronda 1) y supuestos documentados para Import/Export y fecha en historial.
