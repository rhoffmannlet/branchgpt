# Resumen — req-20250606-00001

**Estado:** aprobado  
**Título:** MVP BranchGPT — chat ramificado, grafo y persistencia local

## Qué se pidió

- POC frontend local: chat con OpenAI (gpt-5.5), solo texto.
- Ramificar conversaciones desde selección de texto; contexto aislado por rama.
- Vista grafo (React Flow) + persistencia Dexie; export/import.

## Qué se hizo

- MVP completo: `graphStore`, `buildLlmContext`, ramificación, chat streaming, títulos IA, grafo navegable, settings con API key local.

## Cómo quedó

- Chat + grafo en split; ramas con contexto ancestral; 24 tests automatizados. Gaps menores E2E/UI y API key en bundle (aceptado POC).

## Relacionado

- — (req fundacional)

## Notas para siguientes reqs

- Base de dominio: nodo = conversación, contexto por rama, sin backend/auth.
- No reabrir alcance OUT (multi-proveedor, colaboración, workspaces).
