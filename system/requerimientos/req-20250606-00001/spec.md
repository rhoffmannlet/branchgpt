# Especificación — req-20250606-00001

## Problema

Los chats lineales convencionales obligan a elegir una sola línea de exploración: bifurcar ideas implica perder contexto, duplicar conversaciones o mezclar hilos no relacionados. BranchGPT resuelve esto ofreciendo un **único grafo de ramas conversacionales** donde cada nodo mantiene su propio contexto (camino desde la raíz) y el usuario puede **bifurcar desde cualquier fragmento de texto** del historial, navegar visualmente y retomar cualquier rama sin perder el trabajo previo.

## Usuarios / contexto

- **Usuario objetivo:** desarrollador o uso personal local (POC).
- **Contexto de uso:** exploración de ideas, alternativas y líneas de razonamiento en paralelo, con aislamiento de contexto por rama.
- **Entorno:** aplicación frontend local en el navegador; sin backend, autenticación ni multi-usuario.
- **Modelo mental:** un solo workspace en forma de DAG; no una lista de conversaciones independientes.

## Alcance

- Chat de **solo texto** con OpenAI **GPT-5.5**: envío de mensajes, **streaming** de respuestas y **renderizado markdown**.
- **Grafo único** (DAG) con React Flow: cada nodo = una rama conversacional; clic en nodo activa el chat de esa rama.
- **Ramificación por selección de texto** en cualquier mensaje (usuario o asistente), no por mensaje completo.
- **Contexto LLM** reconstruido como camino **raíz → nodo activo**; turnos lineales en el mismo nodo se acumulan sin ramificar.
- Tras bifurcar: **padre sigue editable**; ramas hijas conservan **snapshot al momento de la bifurcación** (no ven turnos posteriores del padre).
- **Títulos de nodos** generados por IA con **gpt-5.4-nano**.
- **Borrado** de ramas o turnos permitido si **no son padre** de otros nodos.
- **Persistencia local** primaria (IndexedDB vía Dexie).
- **Export/import** de conversación en JSON versionado (`schemaVersion`), sin incluir API key; import reemplaza la conversación activa.
- **API key** de OpenAI configurada vía `.env` (`VITE_OPENAI_API_KEY`); UI indica si está configurada o no.
- **Layout del grafo:** dagre automático por defecto, drag manual con posiciones persistidas y botón «Reorganizar grafo».
- Chat libre: **sin system prompt configurable por rama** (default mínimo o ninguno especial).
- Tras ramificar, el texto seleccionado **pre-rellena el input** del nodo hijo; el usuario **confirma manualmente** antes de enviar (la rama no se auto-envía).

## Fuera de alcance

- Imágenes, audio, archivos adjuntos.
- Lista de conversaciones / **workspaces múltiples** (un solo grafo por instancia de la app).
- Ramificación por mensaje completo (solo por selección de texto).
- **System prompt configurable** por rama.
- Backend, autenticación, multi-usuario.
- Sincronización multi-dispositivo.
- Varios proveedores LLM simultáneos.
- **Regenerar respuesta** del asistente.
- Colaboración en tiempo real.
- Billing o cuotas integradas.
- Edición retroactiva del contenido de mensajes ya enviados.
- Edición de mensajes que son **ancla** (`branchPoint`) de ramas hijas.

## Criterios de aceptación

### Chat y LLM

- [ ] El usuario puede enviar mensajes de texto y recibir respuestas de **GPT-5.5** con **streaming** visible en tiempo real.
- [ ] Las respuestas del asistente se **renderizan en markdown**.
- [ ] El contexto enviado al LLM corresponde al **camino desde la raíz hasta el nodo activo**, incluyendo los mensajes acumulados en ese nodo.
- [ ] No existe system prompt configurable por rama; el chat opera en modo libre con default mínimo.

### Grafo y navegación

- [ ] La interfaz muestra un **único grafo** donde cada nodo representa una rama conversacional.
- [ ] Al hacer **clic en un nodo**, el panel de chat muestra y activa la conversación de esa rama.
- [ ] Los nodos muestran un **título generado por IA** (gpt-5.4-nano) al crear la rama o tras el primer intercambio significativo.
- [ ] El layout del grafo se calcula automáticamente (dagre); el usuario puede **arrastrar nodos** y las posiciones **persisten** entre sesiones.
- [ ] Existe un botón **«Reorganizar grafo»** que restaura el layout automático.

### Ramificación

- [ ] El usuario puede **seleccionar texto** en cualquier mensaje del historial (usuario o asistente) y **crear una rama** desde esa selección.
- [ ] La nueva rama hereda el contexto hasta el turno de bifurcación más el **texto seleccionado** como punto de ramificación.
- [ ] El texto seleccionado **pre-rellena el input** del nodo hijo; el envío requiere **confirmación manual** del usuario.
- [ ] Tras ramificar, el **nodo padre permanece editable**; los hijos **no reflejan** turnos añadidos al padre después de la bifurcación.
- [ ] Los turnos lineales posteriores en el mismo nodo se acumulan **sin crear nodos nuevos**.

### Borrado e integridad

- [ ] El usuario puede **borrar ramas o turnos** que **no sean padre** de otros nodos.
- [ ] No es posible borrar nodos o turnos que tengan descendientes en el grafo.
- [ ] No es posible editar el contenido de mensajes ya enviados ni mensajes que actúan como **ancla** de ramas hijas.

### Persistencia y configuración

- [ ] El grafo y las conversaciones **persisten localmente** (Dexie/IndexedDB) y se restauran al recargar la aplicación.
- [ ] El usuario puede **exportar** la conversación activa a JSON versionado **sin** la API key.
- [ ] El usuario puede **importar** un JSON versionado, que **reemplaza** la conversación activa.
- [ ] La API key se configura en `.env`; la UI indica si está configurada; la key **no** se persiste en localStorage.

## Dependencias

| Dependencia | Uso |
|-------------|-----|
| OpenAI API — GPT-5.5 | Chat principal (Chat Completions, streaming SSE) |
| OpenAI API — gpt-5.4-nano | Generación de títulos de nodos |
| `VITE_OPENAI_API_KEY` en `.env` | Autenticación con OpenAI (gitignored; `.env.example` con placeholder) |
| Vite + React + TypeScript | Shell de la aplicación POC |
| React Flow | Vista grafo de ramas |
| Zustand | Fuente de verdad del estado |
| Dexie (IndexedDB) | Persistencia primaria del grafo y mensajes |
| dagre (o equivalente) | Layout automático del grafo |

## Riesgos y supuestos

| Tipo | Descripción |
|------|-------------|
| Supuesto (S1) | Tras ramificar, el usuario escribe el siguiente mensaje en el nodo hijo; la rama no se auto-envía sin confirmación. |
| Supuesto (S2) | El padre sigue siendo editable tras bifurcar; los hijos no ven turnos nuevos del padre posteriores a la bifurcación. |
| Supuesto (S3) | El contexto de una rama hija es un snapshot al bifurcar; cambios posteriores en el padre no alteran hijos existentes. |
| Supuesto (S4) | Un solo grafo por instancia de la app (sin workspaces múltiples). |
| Supuesto (S5) | El título IA se genera al crear la rama o tras el primer intercambio significativo (trigger exacto a cargo de implementación). |
| Supuesto (S6) | La ramificación está permitida desde mensajes de usuario y de asistente. |
| Supuesto (S7) | No hay edición retroactiva del contenido de mensajes enviados; solo añadir turnos y borrar nodos/turnos sin hijos. |
| Riesgo | Mapear selección de texto a offsets sobre contenido markdown puede ser complejo y afectar la precisión del punto de bifurcación. |
| Riesgo | Dependencia de disponibilidad, latencia y coste de la API OpenAI para el uso diario del POC. |
| Riesgo | Integridad del árbol al borrar nodos/turnos: reglas incorrectas podrían dejar ramas huérfanas o contextos inconsistentes. |

## Preguntas abiertas

- Ninguna de negocio pendiente; la alineación quedó cerrada (`resuelto_con_usuario`). El **trigger exacto** de generación de título (S5) queda delegado a implementación.
