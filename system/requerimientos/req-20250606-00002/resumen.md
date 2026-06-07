# Resumen — req-20250606-00002

**Estado:** aprobado  
**Título:** Layout de paneles y refinamiento visual

## Qué se pidió

- Mejorar aspecto general de la UI.
- Permitir ocultar grafo o chat y dejar un solo panel visible; restaurar vista split.

## Qué se hizo

- Tres modos `panelLayout`: `split`, `graph-only`, `chat-only` en `uiStore` con persistencia.
- Toggle en header, CTAs contextuales, `fitView` al remontar grafo; CSS incremental.

## Cómo quedó

- Usuario alterna entre trabajar solo en chat o solo en grafo; split sigue siendo default. 46 tests en verde; sin cambios de dominio.

## Relacionado

- req-20250606-00001 (MVP base)

## Notas para siguientes reqs

- `panelLayout` y ancho del grafo son independientes; resize solo en split.
- Cambios de presentación no deben alterar modelo de ramas/contexto.
