import type { Edge, Node } from '@xyflow/react'
import type { GraphNode } from '@/types/graph'
import { isAnchorMessage } from '@/lib/graph/integrity'

export function toReactFlowNodes(
  nodesById: Record<string, GraphNode>,
  activeNodeId: string,
): Node[] {
  return Object.values(nodesById).map((node) => ({
    id: node.id,
    type: 'branch',
    position: node.position ?? { x: 0, y: 0 },
    data: {
      title: node.title ?? (node.parentId === null ? 'Raíz' : 'Nueva rama'),
      isActive: node.id === activeNodeId,
      messageCount: node.messages.length,
    },
  }))
}

export function toReactFlowEdges(nodesById: Record<string, GraphNode>): Edge[] {
  return Object.values(nodesById)
    .filter((n) => n.parentId !== null)
    .map((n) => ({
      id: `e-${n.parentId}-${n.id}`,
      source: n.parentId!,
      target: n.id,
      type: 'smoothstep',
    }))
}

export function isMessageAnchor(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
  messageId: string,
): boolean {
  return isAnchorMessage(nodesById, nodeId, messageId)
}
