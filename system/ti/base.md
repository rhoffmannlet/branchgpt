# Base técnica — BranchGPT

## Stack objetivo (POC)

| Capa | Tecnología |
|------|------------|
| Build | Vite |
| UI | React + TypeScript |
| Grafo | React Flow (`@xyflow/react`) |
| Estado | Zustand (o equivalente ligero) |
| Persistencia | localStorage / IndexedDB (Dexie) |
| LLM | API oficial (OpenAI o Anthropic) vía fetch desde frontend |
| Tests | Vitest + Testing Library |

## Arquitectura (alto nivel)

```
src/
├── components/     # Chat, Graph, layout
├── stores/         # Árbol de conversación, nodo activo, settings
├── lib/            # API LLM, reconstrucción de contexto por rama
├── types/          # Conversation, Node, Message, BranchPoint
└── ...
```

## Modelo de datos (conceptual)

- **Conversation**: raíz del árbol; metadatos globales.
- **Node**: `id`, `parentId`, `branchPoint`, `messages[]`, `title?`.
- **BranchPoint**: mensaje origen + opcional rango (párrafo futuro).
- **Message**: `role`, `content`, timestamps.

Contexto para API = reconstruir ruta `root → nodo activo` concatenando mensajes.

## Decisiones técnicas

| ID | Decisión | Motivo |
|----|----------|--------|
| D1 | Todo en frontend para POC | Velocidad, validación de UX |
| D2 | API keys en settings local | Solo uso personal inicial |
| D3 | IDs de req `req-YYYYMMDD-NNNNN` | Trazabilidad del arnés de agentes |

## Arnés de agentes

- Agentes en `.cursor/agents/`
- Artefactos en `system/`
- **coordinador-alineamiento** → conversación previa + `alineacion.md`
- **coordinador-implementacion** → pipeline 1→5; delega a expertos por subagent
- `AGENTS.md` enruta intención (default: arnés en Agent + código); flujos en cada coordinador
- Hook `.cursor/hooks/guard-product-code.mjs` bloquea escritura en producto sin pipeline paso 3–4

## Índice de cambios técnicos

<!-- Añadir enlaces cuando existan carpetas system/ti/cambios{xxx}/ -->

| ID | Fecha | Título |
|----|-------|--------|
| — | — | (ninguno aún) |
