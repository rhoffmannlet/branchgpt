# Alineación — req-20250606-00005

## Resultado

`resuelto_con_usuario` — respuestas explícitas del usuario en ronda 1 + supuestos documentados para Import/Export y fecha en historial.

## Resumen del requerimiento (entendido)

Introducir **multi-conversación** en BranchGPT (POC local): el usuario puede **crear un nuevo chat** (grafo raíz independiente), **ver un historial** de conversaciones guardadas y **cargar** cualquiera de ellas sin perder las demás.

**Distinción de dominio:** «Nuevo chat» ≠ «nueva rama». Ramificar sigue siendo bifurcar dentro del mismo árbol; nuevo chat es un **grafo completo distinto**.

**Estado actual:** persistencia de un solo registro IndexedDB (`id: 'active'`); al abrir la app se carga ese grafo o se inicializa uno vacío. Exportar/Importar JSON existe en el header pero no hay lista ni gestión de conversaciones.

**Alcance v1:** gestión local en IndexedDB; sin sync, backend, búsqueda full-text, carpetas ni merge de grafos.

## Consideraciones de negocio

- Nueva capa **sesión/conversación** sobre el modelo de ramas existente; cada conversación = un árbol completo con su propio historial de nodos.
- El usuario POC puede mantener varios experimentos (p. ej. distintos prompts, ramas de producto) y alternar entre ellos tras recargar.
- **Autosave al cambiar** evita pérdida de trabajo; coherente con expectativa de apps tipo ChatGPT.
- Título **auto + editable** mejora escaneabilidad del historial; fecha de última modificación visible en la lista.
- **Borrado con confirmación** evita acumulación infinita en POC con muchas pruebas.
- **Drawer lateral** para Nuevo chat + Historial: acceso bajo demanda sin reducir permanentemente el espacio del grafo (a diferencia de sidebar fijo).
- Etiquetas claras en UI: distinguir «Nueva rama» (intra-grafo) de «Nuevo chat» / «Nueva conversación».
- Import/Export manual sigue como escape hatch; debe integrarse con el historial sin duplicar fuentes de verdad.

## Consideraciones técnicas (TI)

- Viabilidad **alta**; complejidad **media**. El grafo (`ConversationState`) ya es autocontenido; el cambio es de **modelo de persistencia** y **orquestación de ciclo de vida**.
- **Dexie v2:** tabla `conversations` con `id` (UUID), `title`, `createdAt`, `updatedAt`, `payload`; índice en `updatedAt` para ordenar historial.
- **Migración v1→v2:** registro legacy `id: 'active'` → primera entrada del historial con UUID y título derivado; sin pérdida de datos.
- **Puntero activo:** `lastActiveConversationId` en localStorage (o meta en Dexie); al recargar, restaurar última conversación usada.
- **Refactor:** `repository` (multi-id: list, load, save, delete, create), `usePersistence` (guardar contra id activo; flush/cancel debounce al cambiar).
- **Capa de sesión:** hook o store ligero (`useConversationSession`) que coordine `activeId` + repository + `graphStore` (init/hydrate/replace).
- **Listado:** devolver solo metadatos (`id`, `title`, `updatedAt`) sin hidratar payloads completos (rendimiento con imágenes base64).
- **Carreras de debounce:** flush inmediato y cancelar timer antes de switch; evitar que un save tardío sobrescriba la conversación equivocada.
- **Streaming:** bloquear Nuevo chat, carga de historial y borrado mientras `isStreaming === true`.
- **Estado volátil al cambiar:** reset de `chatMode`, drafts, `isStreaming`, etc. vía `hydrate` / `initConversation`.
- **Import:** añadir al historial o preguntar al usuario (reemplazar activa vs nueva entrada).
- **Export:** solo conversación activa en memoria (sin cambio conceptual respecto al MVP).

## Preguntas y respuestas

| # | Pregunta | Respuesta |
|---|----------|-----------|
| 1 | ¿Guardado al crear nuevo chat o cargar otra del historial? | **A — Guardar automáticamente** la conversación actual antes de cambiar |
| 2 | ¿Título en historial: auto, editable, fecha? | **B — Auto inicial + editable** (renombrar). **Sí** mostrar **fecha de última modificación** en la lista (supuesto documentado) |
| 3 | ¿Eliminar conversaciones del historial? | **Sí** — permitir borrar **con confirmación** |
| 4 | ¿Importar JSON con multi-conversación? | **Supuesto:** añade al historial **o pregunta** al usuario (reemplazar activa vs guardar como nueva) |
| 5 | ¿Exportar JSON? | **Supuesto:** solo la **conversación activa** |
| 6 | ¿Ubicación UI de Nuevo chat + Historial? | **C — Drawer lateral deslizable** |
| 7 | ¿Al recargar la app? | **Sí** — restaurar la **última conversación usada** |
| 8 | ¿Cambio de chat durante streaming/generación? | **Sí** — **bloquear** cambio hasta que termine la generación |

## Supuestos acordados

### Persistencia y modelo (P1–P8)

- **P1:** Identificador UUID por conversación (`generateId` existente en el proyecto).
- **P2:** Campo `title` a nivel de registro Dexie (no depender solo del nodo raíz «Raíz»).
- **P3:** Título auto inicial: título del nodo raíz si existe (IA), si no primeros ~40 caracteres del primer mensaje user, si no «Conversación nueva» + fecha corta.
- **P4:** `updatedAt` en registro raíz; sincronizar con cada save; lista ordenada **más reciente primero**.
- **P5:** Migración transparente: `active` → primera entrada del historial.
- **P6:** Una sola conversación activa a la vez; sin pestañas paralelas.
- **P7:** Sin límite de conversaciones ni aviso de almacenamiento en v1 (POC).
- **P8:** Sin búsqueda ni filtros en historial v1.

### Ciclo de vida y guardado (G1–G5)

- **G1:** Al **Nuevo chat**: flush autosave de la activa → guardar en IndexedDB → `initConversation()` (grafo vacío).
- **G2:** Al **seleccionar del historial**: flush autosave de la activa → cargar payload de la seleccionada → `hydrate`.
- **G3:** Debounce existente (~500 ms) sigue activo; flush/cancel explícito en transiciones.
- **G4:** Al recargar: leer `lastActiveConversationId` → cargar esa conversación; si no existe o fue borrada, crear vacía o activar la más reciente.
- **G5:** Si se borra la conversación activa: confirmación → eliminar de Dexie → crear nueva vacía o activar la siguiente más reciente.

### UI y UX (U1–U7)

- **U1:** **Drawer lateral deslizable** con acceso a historial y acción «Nuevo chat».
- **U2:** Lista muestra: título (editable), fecha de última modificación.
- **U3:** Renombrado inline o equivalente accesible desde el drawer (doble clic, icono editar, etc.).
- **U4:** Borrado por ítem con diálogo de confirmación.
- **U5:** Indicador de conversación actual (nombre o «Sin título») visible en header o drawer.
- **U6:** Botones/acciones de cambio de chat **deshabilitados** mientras `isStreaming === true` (incluye generación de imagen).
- **U7:** Copy claro: «Nueva rama» ≠ «Nuevo chat».

### Import / Export (I1–I3)

- **I1:** Exportar: solo conversación **activa** (mismo schema JSON v2 existente).
- **I2:** Importar: diálogo «¿Reemplazar conversación activa o guardar como nueva en el historial?» (o equivalente).
- **I3:** Si import como nueva: asignar UUID, título derivado del JSON o «Importada» + fecha, añadir al historial y opcionalmente activarla.

### Estado volátil y layout (V1–V2)

- **V1:** `chatMode`, drafts, `titleGeneratedFor` se resetean al cambiar de conversación.
- **V2:** `panelLayout` (req-00002) permanece **global** (preferencia UI del usuario), no por conversación.

### Glosario

| Término | Significado |
|---------|-------------|
| **Conversación (sesión)** | Grafo completo persistido como unidad en IndexedDB |
| **Nodo** | Unidad de mensaje dentro del árbol de una conversación |
| **Nueva rama** | Bifurcación intra-grafo desde un mensaje |
| **Nuevo chat** | Nueva conversación = grafo raíz independiente |

### Alcance IN / OUT v1

| **IN** | **OUT** |
|--------|---------|
| Crear nuevo chat (grafo vacío) | Sync entre dispositivos / cuentas |
| Historial con metadatos (título, fecha) | Búsqueda full-text en historial |
| Cargar conversación del historial | Carpetas, tags, duplicar conversación |
| Título auto + renombrado editable | Sidebar fijo permanente |
| Borrado con confirmación | Merge de dos grafos en uno |
| Autosave al cambiar | Ramas que crucen conversaciones |
| Drawer lateral Nuevo chat + Historial | Export desde ítem del historial (solo activa) |
| Restaurar última activa al recargar | Cuotas / retención automática |
| Migración `active` → historial | Pestañas paralelas |
| Bloqueo de switch durante streaming | Límite de N conversaciones |
| Import: nueva o reemplazar (diálogo) | Compartir conversaciones |

## Criterios de éxito

- El usuario mantiene **≥2 conversaciones** con grafos distintos y alterna entre ellas **sin perder datos** tras recargar.
- **Nuevo chat** guarda automáticamente la anterior y abre grafo vacío.
- El **historial** lista conversaciones con título (editable) y fecha de última modificación, ordenadas por recientes.
- **Cargar** otra conversación persiste la activa y muestra el grafo seleccionado completo.
- **Borrar** una conversación requiere confirmación y no corrompe las demás.
- Al **recargar**, se restaura la última conversación usada.
- Durante **streaming/generación**, no se puede cambiar de chat.
- **Import** integrado con historial (nueva o reemplazar); **Export** de la activa.
- Migración desde registro `active` sin pérdida para usuarios del MVP.
- Ramificar, imágenes (req-00003) y modo Crear imagen (req-00004) siguen funcionando **dentro** de cada conversación.

## Notas de cierre

Alineación cerrada tras una ronda de preguntas y respuestas explícitas del usuario. Expertos negocio y TI validaron viabilidad en ronda inicial; sin dudas bloqueantes tras las respuestas. Supuestos documentados para Import/Export (pregunta 4) y visualización de fecha en lista (pregunta 2).

## Decisión de continuar

_Pendiente confirmación del usuario para invocar coordinador-implementacion._
