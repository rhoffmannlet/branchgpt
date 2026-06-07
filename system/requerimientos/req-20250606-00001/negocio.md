# Resumen de negocio — req-20250606-00001

## Objetivo de negocio

Entregar el **MVP de BranchGPT** como POC frontend local que demuestre el valor diferencial del producto: **explorar ideas por ramas con contexto aislado** mediante un grafo visual navegable, sin replicar la funcionalidad completa de un chat genérico. Este requerimiento materializa la visión de `system/negocio/base.md` en una primera versión usable por un desarrollador en entorno local.

## Alineación con base de negocio

| Principio (`base.md`) | Cómo se cumple en este req |
|------------------------|----------------------------|
| Chat lineal funcional con LLM (frontend local) | Chat texto ↔ GPT-5.5 con streaming y markdown; API key en `.env`. |
| Ramificar desde un mensaje | Ramificación por **selección de texto** en cualquier mensaje (evolución del «párrafo» previsto en base). |
| Vista grafo para navegar ramas | Grafo único DAG en React Flow; clic en nodo activa el chat de la rama. |
| Persistencia local en navegador | Dexie (IndexedDB) + export/import JSON versionado. |
| Una API de proveedor para el MVP | Solo OpenAI (gpt-5.5 + gpt-5.4-nano para títulos). |
| Contexto por rama | Camino raíz → nodo activo; snapshot al bifurcar; ramas hermanas aisladas. |
| Dos vistas: chat y grafo | Chat para trabajar; grafo para orientarse y saltar entre ramas. |
| Nodo = unidad de conversación | Cada nodo tiene identidad, título, mensajes y posición en el árbol. |
| Usuario: desarrollador / uso personal | Sin backend, auth, multi-usuario ni sync. |
| Fuera de alcance POC | Confirmado: sin backend, auth, sync, multi-proveedor, colaboración RT. |

## Decisiones de dominio

1. **Un único grafo por instancia** (S4): no hay lista de conversaciones ni workspaces múltiples; el modelo mental es un solo DAG vivo.
2. **Ramificación granular por texto** (Q 1.1, 1.2, S6): no por mensaje completo; aplicable a mensajes de usuario y asistente en cualquier punto del historial.
3. **Contexto = trayectoria ancestral** (Q 2.5, S2, S3): cada rama recibe el camino desde la raíz hasta el punto de bifurcación; los turnos posteriores en el padre no propagan a hijos ya creados.
4. **Padre siempre editable** (Q 1.4): bifurcar no congela el nodo padre; el usuario puede seguir conversando ahí y retomar cualquier rama cuando quiera.
5. **Confirmación manual al bifurcar** (S1, D-TI-07): el texto seleccionado pre-rellena el input del hijo, pero el envío requiere acción explícita del usuario.
6. **Chat libre** (Q 2.6): sin system prompt configurable por rama; sin restricciones especiales de dominio en el POC.
7. **Borrado con restricción de descendencia** (Q 2.7, S7): se permite borrar ramas o turnos solo si no son padre de otros; no hay edición retroactiva de mensajes enviados.
8. **Anclas inmutables** (D-TI-08): mensajes que son `branchPoint` de ramas hijas no son editables, para preservar la integridad del árbol.
9. **Títulos asistidos por IA** (Q 4.12, S5): cada nodo muestra título generado con gpt-5.4-nano; momento exacto de generación delegado a implementación.
10. **Regenerar respuesta excluido del MVP** (Q 3.9): fuera de alcance por no ser requisito explícito del usuario.

## Impacto en el producto

### Flujos de usuario principales

1. **Conversar en la raíz:** el usuario inicia en el nodo raíz, envía mensajes y recibe respuestas en streaming con markdown.
2. **Explorar una alternativa:** selecciona un fragmento de texto en el historial → se crea nodo hijo → el input se pre-rellena → confirma y envía → la nueva rama evoluciona con contexto aislado.
3. **Navegar el grafo:** hace clic en otro nodo para retomar esa rama; el chat y el contexto LLM cambian al camino de ese nodo.
4. **Seguir en el padre:** tras bifurcar, puede volver al padre y continuar la conversación original sin afectar ramas ya creadas.
5. **Ordenar y limpiar:** reorganiza el grafo visualmente, borra ramas muertas (sin hijos) y exporta/importa el estado para respaldo o migración.

### Experiencia diferencial

- El producto **no compite** con ChatGPT en features genéricas (regenerar, multimodal, workspaces); compite en **visualización y navegación de ramas** con contexto preservado.
- La **selección de texto** como punto de bifurcación permite ramas más precisas que bifurcar por mensaje entero.
- El **grafo + chat** refuerza el principio de dos vistas: orientación espacial y trabajo conversacional.

### Límites conscientes del POC

- Un solo grafo, un solo proveedor, uso local: acotado para validar el concepto antes de invertir en backend, sync o colaboración.

## Preguntas abiertas

- Ninguna de negocio; alineación cerrada. Pendiente solo definición de implementación para el trigger de título (S5).
