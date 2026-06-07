# Base de negocio — BranchGPT

## Visión

BranchGPT es un wrapper de chat que permite **ramificar conversaciones visualmente**. Cada nodo del grafo es un chat con el contexto de su rama (trayectoria desde la raíz + mensajes del nodo).

## Objetivos del producto (POC)

1. Chat lineal funcional con llamadas a API de LLM (frontend local).
2. Ramificar desde un mensaje (párrafo en iteraciones futuras).
3. Vista grafo para navegar entre ramas (React Flow).
4. Persistencia local en el navegador.
5. Una API de proveedor para el MVP (OpenAI o Anthropic).

## Usuario objetivo (POC)

Desarrollador / uso personal local. Sin multi-usuario ni backend inicial.

## Principios de dominio

- **Contexto por rama**: cada bifurcación lleva solo la cadena ancestral + su chat; no el contexto de ramas hermanas.
- **Dos vistas**: chat (trabajo) y grafo (orientación).
- **Nodo = unidad de conversación** con identidad propia en el árbol.

## Fuera de alcance (POC)

- Backend, auth, sync multi-dispositivo
- Varios proveedores simultáneos
- Colaboración en tiempo real

## Índice de cambios de negocio

<!-- Añadir enlaces cuando existan carpetas system/negocio/cambios{xxx}/ -->

| ID | Fecha | Título |
|----|-------|--------|
| — | — | (ninguno aún) |
