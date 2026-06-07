# Resumen de negocio — req-20250606-00005

## Objetivo de negocio

Introducir **multi-conversación** en BranchGPT para que el usuario POC pueda mantener **varios grafos independientes** (experimentos, temas, pruebas), **alternar** entre ellos con autosave y **retomar** la última sesión tras recargar — sin confundir «nuevo chat» con «nueva rama». Eleva la persistencia local de un único registro `active` a una **capa de sesión/conversación** sobre el modelo de ramas existente, alineado con la expectativa de apps tipo ChatGPT en uso personal.

## Alineación con base de negocio

| Principio (`base.md`) | Cómo se cumple en este req |
|------------------------|----------------------------|
| Contexto por rama | Cada **conversación** es un árbol completo; la ramificación y el contexto ancestral siguen **dentro** del grafo activo; no hay ramas que crucen conversaciones. |
| Dos vistas: chat (trabajo) y grafo (orientación) | Sin cambio de dominio en vistas; el drawer de historial es acceso **bajo demanda** sin reducir permanentemente el espacio del grafo. |
| Nodo = unidad de conversación | Los nodos siguen siendo mensajes **dentro** de una conversación; la conversación es la unidad de persistencia de nivel superior. |
| Persistencia local | IndexedDB multi-id con historial, migración desde `active`, puntero de última activa. |
| Usuario: desarrollador / uso personal | Sin sync, backend, cuotas ni multi-usuario; sin límite de conversaciones en v1. |
| Fuera de alcance POC (backend, auth, sync) | Confirmado: gestión 100 % local en navegador. |

## Decisiones de dominio

### Glosario

| Término | Significado |
|---------|-------------|
| **Conversación (sesión)** | Grafo completo persistido como unidad en IndexedDB |
| **Nodo** | Unidad de mensaje dentro del árbol de una conversación |
| **Nueva rama** | Bifurcación intra-grafo desde un mensaje |
| **Nuevo chat** | Nueva conversación = grafo raíz independiente |

### Persistencia y modelo (P1–P8)

1. **UUID por conversación** (P1): identificador único con `generateId` del proyecto.
2. **Título en registro** (P2): campo `title` a nivel de conversación, no solo nodo raíz «Raíz».
3. **Título auto inicial** (P3): nodo raíz IA → ~40 chars primer mensaje user → «Conversación nueva» + fecha corta.
4. **Orden por actividad** (P4): `updatedAt` sincronizado en cada save; lista más reciente primero.
5. **Migración legacy** (P5): `id: 'active'` → primera entrada del historial sin pérdida.
6. **Una activa** (P6): sin pestañas paralelas.
7. **Sin límites v1** (P7): sin tope de conversaciones ni aviso de almacenamiento.
8. **Sin búsqueda v1** (P8): historial sin filtros ni full-text.

### Ciclo de vida y guardado (G1–G5)

9. **Autosave al cambiar** (G1–G2): antes de Nuevo chat o cargar del historial, flush y guardado de la activa (respuesta usuario pregunta 1 — opción A).
10. **Debounce con flush** (G3): debounce ~500 ms preservado; cancel/flush explícito en transiciones.
11. **Restaurar al recargar** (G4): última conversación usada vía `lastActiveConversationId`; fallback si borrada o inexistente.
12. **Borrado de activa** (G5): confirmación → eliminar → nueva vacía o siguiente más reciente.

### UI y UX (U1–U7)

13. **Drawer lateral** (U1): Nuevo chat + historial en panel deslizable (respuesta pregunta 6 — opción C).
14. **Lista con metadatos** (U2): título + fecha de última modificación (supuesto documentado en pregunta 2).
15. **Título editable** (U3): auto inicial + renombrado (respuesta pregunta 2 — opción B).
16. **Borrado con confirmación** (U4): permitido (respuesta pregunta 3).
17. **Indicador de activa** (U5): nombre visible en header o drawer.
18. **Bloqueo en streaming** (U6): no cambiar de chat durante generación (respuesta pregunta 8).
19. **Copy diferenciado** (U7): «Nueva rama» ≠ «Nuevo chat».

### Import / Export (I1–I3)

20. **Export solo activa** (I1): mismo schema JSON v2; sin export desde ítem del historial.
21. **Import con elección** (I2): diálogo reemplazar activa vs nueva entrada (supuesto pregunta 4).
22. **Import como nueva** (I3): UUID, título derivado o «Importada» + fecha, añadir al historial.

### Estado volátil y preferencias (V1–V2)

23. **Reset al cambiar** (V1): `chatMode`, drafts, `titleGeneratedFor` no persisten entre conversaciones.
24. **Layout global** (V2): `panelLayout` (req-00002) es preferencia del usuario, no por conversación.

### Alcance IN / OUT (v1)

25. **IN:** crear nuevo chat, historial con metadatos, cargar conversación, título auto + editable, borrado con confirmación, autosave al cambiar, drawer lateral, restaurar última activa, migración `active`, bloqueo durante streaming, import nueva/reemplazar, export activa.
26. **OUT:** sync, búsqueda, carpetas/tags, duplicar, sidebar fijo, merge de grafos, ramas entre conversaciones, export desde historial, cuotas, pestañas paralelas, límite N conversaciones, compartir.

## Impacto en el producto

### Flujos de usuario nuevos o modificados

1. **Abrir drawer:** el usuario desliza el panel lateral → ve historial ordenado por recientes con título y fecha → identifica la conversación activa.
2. **Nuevo chat:** pulsa «Nuevo chat» → la conversación actual se guarda automáticamente → aparece grafo vacío listo para un nuevo experimento.
3. **Cambiar de conversación:** selecciona otra del historial → la activa se persiste → el grafo cargado muestra nodos, ramas, imágenes y mensajes completos de esa sesión.
4. **Renombrar:** edita el título en el drawer para escanear mejor el historial (p. ej. «Prompt producto A»).
5. **Borrar:** elimina una conversación de prueba tras confirmación; si era la activa, el sistema ofrece nueva vacía o la siguiente más reciente.
6. **Recargar:** al volver a la app, retoma la última conversación usada sin perder el resto del historial.
7. **Durante generación:** mientras hay streaming o generación de imagen, no puede cambiar de chat — evita corrupción o pérdida de estado.
8. **Import/Export:** exporta solo la activa; al importar elige si reemplaza la activa o añade entrada nueva al historial.

### Experiencia diferencial reforzada

- BranchGPT deja de ser «un solo lienzo» y pasa a soportar **múltiples experimentos** locales, coherente con el uso POC de probar prompts y ramas de producto en paralelo.
- El drawer preserva el espacio del grafo frente a un sidebar fijo (req-00002).
- Autosave al cambiar alinea expectativas con herramientas de chat modernas.

### Compatibilidad con reqs anteriores

- **req-00001:** ramificación y grafo intactos **por conversación**.
- **req-00002:** `panelLayout` global; drawer complementa sin sustituir toggles de panel.
- **req-00003:** imágenes user persisten **por conversación**; listado solo metadatos evita cargar base64 innecesario.
- **req-00004:** `chatMode` se resetea al cambiar conversación; bloqueo U6 incluye generación de imagen.

### Límites conscientes

- Sin búsqueda, carpetas ni sync — adecuado para POC personal.
- Sin límite de conversaciones: riesgo de almacenamiento asumido en v1.
- Export solo desde conversación activa; no desde ítem del historial.

## Preguntas abiertas

- Ninguna bloqueante tras alineación cerrada (ronda 1 + supuestos documentados para Import/Export y fecha en lista).
