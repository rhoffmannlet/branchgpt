import type { GraphNode } from '@/types/graph'

export function getChildNodes(
  nodesById: Record<string, GraphNode>,
  parentId: string,
): GraphNode[] {
  return Object.values(nodesById).filter((n) => n.parentId === parentId)
}

export function canDeleteNode(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
  rootId: string,
): boolean {
  if (nodeId === rootId) return false
  return getChildNodes(nodesById, nodeId).length === 0
}

export function isAnchorMessage(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
  messageId: string,
): boolean {
  return getChildNodes(nodesById, nodeId).some(
    (child) => child.branchPoint?.messageId === messageId,
  )
}

export function canDeleteMessage(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
  messageId: string,
): boolean {
  const node = nodesById[nodeId]
  if (!node) return false
  if (isAnchorMessage(nodesById, nodeId, messageId)) return false
  const lastMessage = node.messages[node.messages.length - 1]
  return lastMessage?.id === messageId
}
