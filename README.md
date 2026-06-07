# BranchGPT — laboratorio de orquestación de agentes

Este repositorio es, ante todo, un **experimento de trabajo con agentes de IA**. BranchGPT — un chat con conversaciones ramificadas en forma de grafo — es el **producto de laboratorio**: algo concreto y suficientemente rico para obligar a un sistema de agentes a especificar, diseñar, implementar, probar y validar cambios reales.

El objetivo no era solo construir una app de chat, sino responder a una pregunta más interesante:

> *¿Puede un esquema de agentes especializados, coordinados por reglas explícitas, abordar requerimientos de software de forma ordenada y trazable?*

La respuesta práctica de este repo: **sí, con matices**. El arnés no sustituye el criterio humano, pero sí canaliza el trabajo, deja huella documental y evita que un único agente “haga de todo” sin estructura.

---

## Qué contiene el repo

| Pieza | Qué es |
|-------|--------|
| **BranchGPT** (`src/`) | POC frontend local: chat + grafo de ramas + persistencia en el navegador |
| **Arnés de agentes** (`.cursor/`, `AGENTS.md`, `system/`) | Sistema de coordinación: alineación previa, pipeline de implementación, artefactos por requerimiento |
| **Historial de reqs** (`system/requerimientos/`) | Cinco requerimientos completos, cada uno con spec, plan TI, código, QA y conclusión |

Si te interesa **cómo orquestar agentes**, empieza por las secciones del arnés. Si te interesa **la app**, ve al final (“Estado de BranchGPT”) y a la sección de ejecución.

---

## El arnés de agentes en pocas palabras

En lugar de pedirle a Cursor “implementa esto” y que un solo agente toque todo, definimos **roles con responsabilidades acotadas** y **dos fases**:

1. **Alineación** — conversación para resolver dudas de negocio y técnica *antes* de escribir código.
2. **Implementación** — pipeline secuencial donde cada experto produce su artefacto y pasa el testigo al siguiente.

Todo queda registrado en `system/requerimientos/req-YYYYMMDD-NNNNN/`: no solo el código, sino también *por qué* se hizo así.

### Roles

| Agente | Rol |
|--------|-----|
| **coordinador-alineamiento** | Abre el req, conversa contigo, cierra `alineacion.md` |
| **coordinador-implementacion** | Orquesta el pipeline; no escribe spec ni código |
| **experto-negocio** | `spec.md` + `negocio.md` |
| **experto-ti** | `ti.md` (plan técnico y criterios de prueba) |
| **experto-desarrollador** | Código en `src/` + `desarrollador.md` |
| **experto-qa** | Tests + `qa.md` |
| **experto-validador** | Revisión transversal → `conclusion.md` + `resumen.md` |

Las instrucciones de cada rol viven en `.cursor/agents/`. El mapa completo de quién escribe qué está en [`AGENTS.md`](./AGENTS.md).

### Candado de código

Para que el experimento sea honesto, el producto (`src/`, `index.html`) **no se modifica libremente**. Un hook de Cursor (`.cursor/hooks/guard-product-code.mjs`) bloquea escrituras salvo que el pipeline esté activo en los pasos de desarrollo o QA. Así el agente “de la ventana” no puede saltarse el proceso por accidente.

### Memoria entre requerimientos

Cada req cerrado deja un `resumen.md` breve. Los expertos de negocio y TI lo leen en reqs futuros para no repetir errores ni reabrir decisiones ya tomadas.

### Flujo visual

```mermaid
flowchart TD
    U[Usuario en Agent mode] --> P{¿Toca código de producto?}
    P -->|No| Q[Consulta directa]
    P -->|Sí| A[¿Activo el arnés?]
    A --> CA[coordinador-alineamiento]
    CA --> D[Dudas negocio + TI]
    D --> AL[alineacion.md]
    AL --> C{¿Implementar?}
    C -->|Sí| CI[coordinador-implementacion]
    CI --> N[1. experto-negocio]
    N --> T[2. experto-ti]
    T --> Dv[3. experto-desarrollador]
    Dv --> QA[4. experto-qa]
    QA --> V[5. experto-validador]
    V --> R{APROBADO / RECHAZADO}
```

---

## Cómo usar el arnés, paso a paso

Necesitas **Cursor** con este repo abierto y los agentes/subagentes configurados (ya vienen en `.cursor/agents/`).

### 1. Envía un prompt en **Agent mode**

Describe un cambio que implique modificar la app, por ejemplo:

> *“Quiero poder ocultar el panel del grafo y dejar solo el chat visible.”*

### 2. El sistema pregunta si activar el arnés

Si el cambio afecta `src/` o `index.html`, el agente debe preguntar:

> *¿Activo el arnés (alineación → implementación)? Por defecto sí; di «sin pipeline» para excepción.*

- **Sí (default)** → entra la fase de alineación.
- **«sin pipeline» / «consulta rápida»** → respuesta puntual sin crear un req (solo para consultas o cambios fuera de producto).

### 3. Fase de alineación

Se invoca **coordinador-alineamiento**, que:

1. Asigna un id (`req-20250606-00001`, etc.) y crea `system/requerimientos/<id>/meta.md`.
2. Consulta en paralelo a **experto-negocio** y **experto-ti** (modo alineación: solo devuelven dudas, no escriben archivos).
3. Te hace preguntas concretas hasta aclarar alcance, supuestos y trade-offs.
4. Cierra **`alineacion.md`** y marca el req como **`alineado`**.

Aquí tú tienes voz activa: puedes responder dudas, acotar alcance o decir “continuar así” si prefieres que el sistema decida con supuestos documentados.

### 4. Confirmación de implementación

Cuando la alineación está cerrada, el coordinador pregunta si correr el pipeline. Si confirmas:

### 5. Pipeline de implementación

**coordinador-implementacion** toma el relevo y delega en orden:

| Paso | Agente | Produce | Efecto visible |
|------|--------|---------|----------------|
| 1 | experto-negocio | `spec.md`, `negocio.md` | Qué se pide y por qué |
| 2 | experto-ti | `ti.md` | Cómo se implementará y qué probar |
| 3 | experto-desarrollador | Código + `desarrollador.md` | Cambios en `src/` |
| 4 | experto-qa | Tests + `qa.md` | Suite automatizada |
| 5 | experto-validador | `conclusion.md`, `resumen.md` | Veredicto final |

Si el validador **rechaza**, el coordinador re-delega al paso indicado (negocio, TI, dev o QA) y repite desde ahí.

### 6. Qué verás en el repo

Tras un req completo tendrás una carpeta como:

```
system/requerimientos/req-20250606-00003/
├── meta.md           # estado y trazabilidad
├── alineacion.md     # acuerdos previos contigo
├── spec.md           # requisitos
├── negocio.md        # reglas de dominio
├── ti.md             # diseño técnico
├── desarrollador.md  # notas de implementación
├── qa.md             # resultados de pruebas
├── conclusion.md     # veredicto
└── resumen.md        # memoria para reqs futuros
```

Puedes leer esa carpeta como un **informe de proyecto**: qué se pidió, cómo se pensó y qué quedó hecho.

---

## Requerimientos procesados con el arnés

En la sesión de experimentación comenzó con el proyecto vacio, solo con la configuración del sistema de gentes (.cursor** + system**). Luego, se completaron **5 requerimientos**, todos **aprobados**:

| ID | Tema | Tests al cierre |
|----|------|-----------------|
| [req-20250606-00001](./system/requerimientos/req-20250606-00001/) | MVP: chat ramificado, grafo React Flow, persistencia Dexie, OpenAI | 24 |
| [req-20250606-00002](./system/requerimientos/req-20250606-00002/) | Mejora visual + modo un panel (solo chat o solo grafo) | 46 |
| [req-20250606-00003](./system/requerimientos/req-20250606-00003/) | Adjuntar imágenes al chat (visión multimodal) | 74 |
| [req-20250606-00004](./system/requerimientos/req-20250606-00004/) | Modo “crear imágenes” vía API de generación | 111 |
| [req-20250606-00005](./system/requerimientos/req-20250606-00005/) | Multi-conversación, historial en drawer, autosave | 135 |

**Estado actual de la suite:** 136 tests automatizados pasando (`npm test`).

Cada fila es un ciclo completo alineación → implementación → validación. La progresión de tests (24 → 136) refleja cómo el arnés fue acumulando cobertura sin perder regresión.

---

## Estado de BranchGPT (el producto)

BranchGPT es un **POC local** para explorar conversaciones con **ramificación visual**:

- Cada **nodo del grafo** es un chat con el contexto de su rama (ancestros + mensajes propios).
- Puedes **ramificar** desde un mensaje (al seleccionar texto) y navegar entre ramas en un grafo interactivo.
- **Persistencia** en el navegador (IndexedDB vía Dexie); varias conversaciones con historial en un drawer lateral.
- Integración con **OpenAI**: chat de texto, visión con imágenes adjuntas y modo de generación de imágenes.
- UI en **React + TypeScript + Vite**, grafo con **React Flow**, estado con **Zustand**.

### Qué funciona hoy

- Chat con streaming, títulos generados por IA y export/import de conversaciones.
- Grafo navegable con layout automático; alternancia chat ↔ grafo o modo un solo panel.
- Imágenes en mensajes (miniaturas + lightbox) y modo “Crear imagen”.
- Múltiples conversaciones independientes con autosave y restauración de la última activa.

### Qué queda fuera (POC)

- Backend, autenticación, sync multi-dispositivo.
- Multi-proveedor de LLM, colaboración en tiempo real, despliegue productivo.
- La API key vive en el frontend (aceptado para uso personal/local).

BranchGPT es usable como herramienta personal; no está pensado como producto cerrado. El valor principal de publicar este repo es mostrar **el proceso con agentes**, no vender una app terminada.

---

## Cómo ejecutar la app

Requisitos: **Node.js 18+**, una **API key de OpenAI**.

```bash
npm install
```

Crea un archivo `.env` en la raíz (no se commitea):

```env
VITE_OPENAI_API_KEY=tu_clave_aqui

# Opcionales
VITE_OPENAI_MODEL=gpt-5.5
VITE_OPENAI_TITLE_MODEL=gpt-5.4-nano
VITE_OPENAI_REASONING_EFFORT=medium
```

```bash
npm run dev      # servidor de desarrollo
npm test         # suite de tests
npm run build    # build de producción
```

Abre la URL que muestre Vite (normalmente `http://localhost:5173`). Si falta la API key, la app muestra un aviso en pantalla.

---

## Estructura del repositorio

```
BranchGPT/
├── src/                    # Código de la app (producto)
├── .cursor/
│   ├── agents/             # Definición de cada agente/subagente
│   ├── hooks/              # Candado guard-product-code
│   └── rules/              # Reglas de Cursor (arnés)
├── system/
│   ├── negocio/base.md     # Visión y dominio de BranchGPT
│   ├── ti/base.md          # Stack y convenciones técnicas
│   ├── templates/          # Plantillas de artefactos por req
│   └── requerimientos/     # Historial de reqs (el “libro de obra”)
├── AGENTS.md               # Documentación detallada del arnés
└── README.md               # Este archivo
```

---

## Lecturas recomendadas

1. **[`AGENTS.md`](./AGENTS.md)** — referencia completa del sistema de agentes.
2. **`system/requerimientos/req-20250606-00001/`** — el req fundacional; buen punto de partida para ver el pipeline de punta a punta.
3. **`.cursor/agents/coordinador-alineamiento.md`** y **`coordinador-implementacion.md`** — los dos únicos orquestadores con flujo explícito.

---

## Licencia y uso

Proyecto publicado como experimento. Úsalo como inspiración para tus propios esquemas de agentes: copia la idea de roles, artefactos y candados; adapta los agentes a tu stack y a tus reglas.

Si tienes feedback sobre el arnés o sobre BranchGPT, issues y PRs son bienvenidos.
