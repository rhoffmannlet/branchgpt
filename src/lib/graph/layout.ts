import dagre from '@dagrejs/dagre'
import type { GraphNode } from '@/types/graph'

const NODE_WIDTH = 180
const NODE_HEIGHT = 60

export function applyDagreLayout(
  nodesById: Record<string, GraphNode>,
  rootId: string,
  direction: 'TB' | 'LR' = 'TB',
): Record<string, { x: number; y: number }> {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: direction, nodesep: 50, ranksep: 80 })

  for (const node of Object.values(nodesById)) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }

  for (const node of Object.values(nodesById)) {
    if (node.parentId) {
      g.setEdge(node.parentId, node.id)
    }
  }

  dagre.layout(g)

  const positions: Record<string, { x: number; y: number }> = {}
  for (const node of Object.values(nodesById)) {
    const layoutNode = g.node(node.id)
    if (layoutNode) {
      positions[node.id] = {
        x: layoutNode.x - NODE_WIDTH / 2,
        y: layoutNode.y - NODE_HEIGHT / 2,
      }
    }
  }

  if (!positions[rootId] && nodesById[rootId]) {
    positions[rootId] = { x: 0, y: 0 }
  }

  return positions
}

export function mergeManualPositions(
  nodesById: Record<string, GraphNode>,
  dagrePositions: Record<string, { x: number; y: number }>,
): Record<string, { x: number; y: number }> {
  const result = { ...dagrePositions }
  for (const node of Object.values(nodesById)) {
    if (node.position) {
      result[node.id] = node.position
    }
  }
  return result
}
