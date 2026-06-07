# Alineación — req-20250606-00001

## Resultado

`resuelto_con_usuario` — respuestas explícitas del usuario + supuestos documentados para decisiones delegadas a TI y temas no respondidos.

## Resumen del requerimiento (entendido)

BranchGPT es un **POC frontend local** de chat ramificado con **grafo visual**: un único workspace en forma de DAG donde **cada nodo es una rama conversacional**. El usuario conversa en el nodo activo (turnos lineales acumulan en el mismo nodo), puede **bifurcar desde una selección de texto** en cualquier mensaje del historial, navegar el grafo y retomar cualquier rama. Integración LLM: **OpenAI**, modelo principal **GPT-5.5**, solo texto, **streaming** y **markdown** renderizado. Títulos de nodos generados con **gpt-5.4-nano**. API key vía **`.env`** (Vite). Stack: Vite, React, TypeScript, React Flow, Zustand, persistencia local.

## Consideraciones de negocio

- Valor diferencial: explorar ideas por **ramas con contexto aislado**, no replicar ChatGPT completo.
- Modelo mental del usuario: **un solo grafo** (no lista de conversaciones independientes); contexto = **camino desde la raíz** hasta el nodo actual.
- Ramificación por **selección de texto** (no por mensaje completo); desde cualquier mensaje (usuario o asistente).
- Tras bifurcar, el **padre sigue editable**; hijos no heredan turnos posteriores del padre (snapshot al bifurcar).
- Borrado de ramas o turnos permitido si **no son padre** de otros.
- Chat libre: sin system prompt configurable por rama (default mínimo o ninguno especial).
- Usuario objetivo: desarrollador / uso personal local.

## Consideraciones técnicas (TI)

- **Viabilidad:** alta; complejidad media en mapeo selección↔offsets sobre markdown y reglas de integridad del árbol.
- **Modelo de datos:** `Node { id, parentId, messages[], branchPoint?, title?, position? }`; `branchPoint` con `messageId`, offsets y texto seleccionado.
- **Persistencia:** IndexedDB vía **Dexie** (primario); localStorage solo preferencias ligeras.
- **Export/import:** JSON versionado (`schemaVersion`), sin API key; import reemplaza conversación activa.
- **Layout grafo:** dagre automático por defecto + drag manual con posiciones persistidas; botón “Reorganizar grafo”.
- **LLM principal:** OpenAI **Chat Completions** (`/v1/chat/completions`), `gpt-5.5`, streaming SSE; contexto reconstruido en cliente desde el grafo.
- **Títulos:** llamada aparte a `gpt-5.4-nano`.
- **API key:** `VITE_OPENAI_API_KEY` en `.env` (gitignored); `.env.example` con placeholder; no persistir key en localStorage.
- **Fuente de verdad:** Zustand; React Flow como vista derivada.

## Preguntas y respuestas

| # | Pregunta | Respuesta |
|---|----------|-----------|
| 1.1 | ¿Desde qué se ramifica? | Selección de texto en el chat (no mensaje completo). |
| 1.2 | ¿Desde dónde en el historial? | Cualquier mensaje, con cualquier selección de texto. |
| 1.3 | ¿Un árbol o varias conversaciones? | Un único grafo; cada nodo = rama; contexto = camino al nodo actual. |
| 1.4 | ¿Padre editable tras ramificar? | Sí; siempre ver grafo y retomar desde donde quiera. |
| 2.5 | ¿Contexto LLM por rama? | Sí. Raíz = inicio; turnos sin ramificar = mismo nodo. Nueva rama: contexto hasta el turno + texto seleccionado como bifurcación. |
| 2.6 | ¿System prompt configurable? | Chat libre; sin restricciones especiales por rama (default mínimo). |
| 2.7 | ¿Editar/borrar historial? | Puede borrar ramas o turnos si no son padres de otros. |
| 3.8 | ¿Streaming? | Sí. |
| 3.9 | ¿Regenerar respuesta del asistente? | Usuario no entendió el concepto → **fuera del MVP** (ver supuestos). |
| 3.10 | ¿Markdown renderizado? | Sí. |
| 4.11 | ¿Clic en nodo abre chat activo? | Sí. |
| 4.12 | ¿Títulos en nodos? | Sí; generación con IA usando **gpt-5.4-nano**. |
| 4.13 | ¿Layout del grafo? | Decisión TI: dagre + drag persistido. |
| 5.x | Persistencia, export, API key | TI: Dexie, export/import JSON, key en `.env`. |
| 7.x | Responses API vs Completions; reasoning_effort | No respondido → supuestos TI (ver abajo). |

## Supuestos acordados

### Negocio (S1–S7)

- **S1:** Tras ramificar, el usuario escribe el siguiente mensaje en el nodo hijo (rama no se auto-envía sin confirmación).
- **S2:** Padre editable = se puede seguir conversando en el padre; hijos no ven turnos nuevos del padre posteriores a la bifurcación.
- **S3:** Contexto de rama hija = snapshot al bifurcar; cambios posteriores en el padre no alteran hijos existentes.
- **S4:** Un solo grafo por instancia de la app (sin workspaces múltiples).
- **S5:** Título IA se genera al crear rama o tras primer intercambio significativo (trigger exacto a cargo de implementación).
- **S6:** Ramificación desde mensajes de usuario y asistente.
- **S7:** No hay edición retroactiva del contenido de mensajes enviados; solo añadir turnos y borrar nodos/turnos sin hijos.

### Técnicos (D-TI)

- **D-TI-01:** IndexedDB (Dexie) como persistencia primaria.
- **D-TI-02:** Export/import JSON versionado, sin API key.
- **D-TI-03:** Layout dagre automático + drag manual persistido.
- **D-TI-04:** Chat Completions (no Responses API); abstracción `lib/llm` por si hay que migrar.
- **D-TI-05:** `reasoning_effort: "medium"` por defecto para `gpt-5.5`; opcional vía `.env` `VITE_OPENAI_REASONING_EFFORT`.
- **D-TI-06:** API key solo en `.env`; UI indica configurada/no configurada.
- **D-TI-07:** Texto seleccionado al ramificar → pre-rellena input como primer mensaje `user` de la rama; confirmación manual antes de enviar.
- **D-TI-08:** No editar mensajes que son ancla (`branchPoint`) de ramas hijas.

### Alcance IN / OUT

| **IN (MVP)** | **OUT (POC inicial)** |
|---|---|
| Chat texto ↔ GPT-5.5, streaming, markdown | Imágenes, audio, archivos |
| Grafo único de ramas (React Flow) | Lista de conversaciones / workspaces múltiples |
| Ramificación por selección de texto | Ramificación por mensaje completo |
| Contexto = camino root → nodo activo | System prompt configurable por rama |
| Navegación grafo ↔ chat; títulos + IA (nano) | Backend, auth, multi-usuario |
| Borrado de ramas/turnos sin descendientes | Sync multi-dispositivo |
| Persistencia local (Dexie) + export/import JSON | Varios proveedores LLM |
| API key vía `.env` | Regenerar respuesta del asistente |
| | Colaboración en tiempo real |
| | Billing/cuotas integradas |

## Notas de cierre

Alineación cerrada tras una ronda de preguntas y respuestas del usuario. Decisiones técnicas no respondidas explícitamente fueron resueltas por experto-TI y documentadas como supuestos. «Regenerar respuesta» quedó fuera del MVP por no ser requisito explícito del usuario.

## Decisión de continuar

_Pendiente — usuario debe confirmar invocación de coordinador-implementacion._
