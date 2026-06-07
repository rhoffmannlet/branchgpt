# Sistema de agentes (BranchGPT)

Este repositorio usa un arnés de agentes para procesar requerimientos. Los agentes viven en `.cursor/agents/`. Los artefactos viven en `system/`.

**Los flujos de ejecución están definidos solo en:**

- `.cursor/agents/coordinador-alineamiento.md`
- `.cursor/agents/coordinador-implementacion.md`

Este documento define **enrutamiento**, **quién escribe qué**, **cuándo** y **qué se pasa entre agentes**.

---

## Enrutamiento

El default depende del **modo de Cursor** y de si el mensaje implica **modificar código de producto** (`src/`, `index.html`).

### Ask mode

Solo consulta: leer, explicar, revisar. **No modificar archivos.**

### Agent mode

| Situación | Acción |
|-----------|--------|
| Solo lectura / explicación | Consulta directa. No invocar coordinadores. |
| Va a tocar código de producto | **Arnés por defecto.** No escribir en `src/` ni `index.html` hasta pasar por el pipeline (o excepción explícita). |
| Usuario dice **«sin pipeline»**, **«consulta rápida»** o **«solo explícame»** | Consulta con cambio mínimo permitido; documentar la excepción en la respuesta. |
| Existe `req` en `en_progreso` sobre el mismo tema | Retomar **`coordinador-implementacion`** con ese `req_id`; no crear req nuevo. |
| Existe `req` en `alineado` pendiente de implementar | Preguntar si invocar **`coordinador-implementacion`** con ese `req_id`. |

### Pregunta de activación (Agent + código)

Antes de escribir código, pregunta en una línea:

> **Esto implica cambios en el código. ¿Activo el arnés (alineación → implementación)? Por defecto sí; di «sin pipeline» para excepción.**

Solo tras confirmación (o si el usuario ya pidió el arnés):

| Paso | Acción |
|------|--------|
| Activar arnés | Invocar **`coordinador-alineamiento`**. No ejecutar alineación ni pipeline tú mismo. |
| Alineación cerrada + usuario confirma implementación | Invocar **`coordinador-implementacion`** con el `req_id`. |

### Candado de código

Mientras no haya pipeline activo en paso **3-desarrollador** o **4-qa**, está **prohibido** usar herramientas de escritura sobre `src/` e `index.html`. El hook `.cursor/hooks/guard-product-code.mjs` lo refuerza.

**Excepciones sin pipeline** (cambios fuera de producto): `package.json`, configs de build/test, `.cursor/`, `system/`, documentación raíz.

### Consulta (sin arnés)

Responder o explorar directamente. No invocar coordinadores ni crear archivos en `system/requerimientos/`. No tocar `src/` ni `index.html` salvo excepción explícita del usuario.

---

## Coordinadores

| Agente | Archivo | Fase |
|--------|---------|------|
| **coordinador-alineamiento** | `.cursor/agents/coordinador-alineamiento.md` | Conversación previa negocio+TI; crea `req_id`, `meta.md`, `alineacion.md` |
| **coordinador-implementacion** | `.cursor/agents/coordinador-implementacion.md` | Pipeline 1→5 tras alineación cerrada |

---

## Agentes y responsabilidades

| Agente | Escribe archivos | No escribe |
|--------|------------------|------------|
| **coordinador-alineamiento** | `meta.md` (estados alineacion/alineado), `alineacion.md` | `spec`, `negocio`, `ti`, `work/`, código, tests |
| **coordinador-implementacion** | `system/work/*` (inicialización), `meta.md` (estados en_progreso/aprobado/rechazado) | `spec`, `negocio`, `ti`, `desarrollador`, `qa`, `conclusion`, `resumen`, `alineacion.md`, código, tests |
| **experto-negocio** | `spec.md`, `negocio.md` (solo pipeline); modo alineación: **ningún archivo** | Plan TI, código, tests, `conclusion`, `resumen`, `alineacion.md` |
| **experto-ti** | `ti.md` (solo pipeline); modo alineación: **ningún archivo** | `spec`, `negocio`, código, tests, `conclusion`, `resumen`, `alineacion.md` |
| **experto-desarrollador** | `desarrollador.md`, código; puede **añadir** en `system/work/memoria.md` | `spec`, `negocio`, `ti`, `qa`, `conclusion`, `resumen`, `alineacion.md` |
| **experto-qa** | `qa.md`, tests; puede **añadir** en `system/work/memoria.md` | `spec`, `negocio`, `ti`, `desarrollador`, `conclusion`, `resumen`, `alineacion.md` |
| **experto-validador** | `conclusion.md`, `resumen.md` | Código, tests, `meta.md`, `alineacion.md`, bases |

**Regla:** cada experto es dueño de sus artefactos del pipeline. No modifica archivos de otro experto. Solo **lee** inputs que le correspondan.

**Excepción transversal:** expertos del pipeline pueden **añadir** notas en `system/work/memoria.md` (no borrar sin coordinador-implementacion).

---

## Flujo global

```
Usuario (Agent mode)
  │  ¿Va a tocar código? → default: arnés
  ▼
coordinador-alineamiento
  │  crea req_id + meta (alineacion)
  │  delega experto-negocio + experto-ti (modo alineación, sin archivos)
  │  preguntas al usuario (bucle hasta sin dudas o "continuar así")
  │  escribe alineacion.md + meta (alineado)
  │  ¿Confirmar implementación?
  ▼
coordinador-implementacion
  │  precondición: alineacion.md + meta.alineado
  │  limpia work/, copia plantillas restantes, meta (en_progreso)
  │
  ├─► experto-negocio      → spec.md, negocio.md
  ├─► experto-ti           → ti.md
  ├─► experto-desarrollador → desarrollador.md + código
  ├─► experto-qa           → qa.md + tests
  └─► experto-validador    → conclusion.md + resumen.md
```

---

## Fase de alineación (coordinador-alineamiento)

| Momento | Quién | Qué |
|---------|-------|-----|
| Inicio | coordinador-alineamiento | Asigna `req_id`, crea carpeta, `meta.md` (`alineacion`) |
| Análisis | experto-negocio + experto-ti | Modo alineación: leen resúmenes cerrados + bases; devuelven dudas/consideraciones (**sin archivos**) |
| Conversación | coordinador-alineamiento | Pregunta al usuario; repite hasta resolver o "continuar así" |
| Cierre | coordinador-alineamiento | Escribe `alineacion.md` (siempre, incluso "sin necesidad de alinear") |
| Cierre | coordinador-alineamiento | `meta.md` → `alineado`; pide confirmación para implementación |

---

## Pipeline de implementación (coordinador-implementacion)

| Paso | Coordinador pasa al experto | Experto escribe | Coordinador después |
|------|----------------------------|-----------------|---------------------|
| **0 — Prep** | — | — | Limpia `work/`, copia plantillas (`spec`…`conclusion`), `meta` → `en_progreso` |
| **1 — Negocio** | `alineacion.md`, `work/`, `negocio/base.md`, resúmenes cerrados | `spec.md`, `negocio.md` | `paso_actual` → 2-ti |
| **2 — TI** | `alineacion.md`, `spec.md`, `negocio.md`, `ti/base.md`, resúmenes cerrados | `ti.md` | → 3-desarrollador |
| **3 — Dev** | `alineacion.md`, `ti.md`, `spec.md` | `desarrollador.md` + código | → 4-qa |
| **4 — QA** | `ti.md`, `desarrollador.md`, `spec.md`, código | `qa.md` + tests | → 5-validador |
| **5 — Validador** | Todos los archivos del req + bases + `memoria.md` | `conclusion.md`, `resumen.md` | `aprobado` o `rechazado` + reintento |

### Rechazo del validador

| paso_retorno | Re-delega a | Reescribe |
|--------------|-------------|-----------|
| `negocio` | experto-negocio | `spec.md`, `negocio.md` |
| `ti` | experto-ti | `ti.md` |
| `desarrollador` | experto-desarrollador | `desarrollador.md` + código |
| `qa` | experto-qa | `qa.md` + tests |

---

## Estados de `meta.md`

```
alineacion → alineado → en_progreso → aprobado | rechazado
```

| Estado | Quién lo establece |
|--------|-------------------|
| `alineacion` | coordinador-alineamiento (inicio) |
| `alineado` | coordinador-alineamiento (fin, con `alineacion.md`) |
| `en_progreso` | coordinador-implementacion (inicio pipeline) |
| `aprobado` / `rechazado` | coordinador-implementacion (post-validador) |

---

## Archivos obligatorios por requerimiento

| Archivo | Dueño | Fase |
|---------|-------|------|
| `meta.md` | coordinador-alineamiento (inicio) + coordinador-implementacion (resto) | Siempre |
| `alineacion.md` | coordinador-alineamiento | Antes del pipeline |
| `spec.md` | experto-negocio | Pipeline |
| `negocio.md` | experto-negocio | Pipeline |
| `ti.md` | experto-ti | Pipeline |
| `desarrollador.md` | experto-desarrollador | Pipeline |
| `qa.md` | experto-qa | Pipeline |
| `conclusion.md` | experto-validador | Pipeline (cierre) |
| `resumen.md` | experto-validador | Pipeline (cierre); memoria inter-req |

Plantillas en `system/templates/requerimiento/`.

### Memoria inter-req (`resumen.md`)

- **Dueño:** experto-validador (junto con `conclusion.md`, solo al cierre).
- **Consumidores:** experto-negocio y experto-ti en **modo alineación** y **modo pipeline**.
- **Contenido:** qué se pidió, qué se hizo, cómo quedó, estado; conciso (~20 líneas).
- **Lectura:** reqs con `meta.md` en `aprobado` o `rechazado`; excluir el req actual; máx. 8 más recientes por id.
- **No sustituye** `negocio/base.md` ni `ti/base.md`.

---

## Estructura `system/`

```
system/
├── templates/
├── work/                   # gitignored; coordinador-implementacion inicializa
├── negocio/base.md
├── ti/base.md
└── requerimientos/
    └── req-YYYYMMDD-00001/
        ├── meta.md
        ├── alineacion.md     # fase alineación
        ├── spec.md
        ├── negocio.md
        ├── ti.md
        ├── desarrollador.md
        ├── qa.md
        ├── conclusion.md
        └── resumen.md          # memoria para reqs futuros
```

---

## IDs de requerimiento

Formato: `req-YYYYMMDD-NNNNN` (ej. `req-20250605-00001`). El **coordinador-alineamiento** asigna el ID al iniciar la fase de alineación.

---

## Qué no hace el agente por defecto

- No escribe en `src/` ni `index.html` en Agent mode sin pipeline activo (pasos 3–4) o excepción explícita «sin pipeline».
- No crea `system/requerimientos/` en modo consulta.
- No ejecuta pipeline sin pasar por coordinador-alineamiento (salvo reqs ya alineados explícitamente indicados por el usuario).
- No escribe artefactos de expertos sin ser el dueño.
- No salta pasos; eso lo deciden los coordinadores.

## Enforcement

| Capa | Archivo | Función |
|------|---------|---------|
| Regla Cursor | `.cursor/rules/harness.mdc` | Recordatorio imperativo en cada sesión Agent |
| Hook | `.cursor/hooks/guard-product-code.mjs` | Bloquea escritura en código de producto sin pipeline |
| Estado | `system/work/objetivos.md` | `req_id` + `estado` del pipeline activo |
