import type { GraphNode, MessageImage, MessageRole } from '@/types/graph'
import type { LlmMessage } from '@/types/llm'
import { buildUserContentParts } from '@/lib/images/llmParts'
import { stripImgTokensForDisplay } from '@/lib/images/tokens'

const SYSTEM_PROMPT = 'You are a helpful assistant.'

export interface DisplayMessage {
  nodeId: string
  messageId: string
  role: MessageRole
  content: string
  images?: MessageImage[]
}

export function getPathToRoot(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
): GraphNode[] {
  const path: GraphNode[] = []
  let current = nodesById[nodeId]
  while (current) {
    path.unshift(current)
    if (!current.parentId) break
    current = nodesById[current.parentId]
  }
  return path
}

function pushDisplayMessage(
  messages: DisplayMessage[],
  node: GraphNode,
  msg: GraphNode['messages'][number],
  content: string,
) {
  messages.push({
    nodeId: node.id,
    messageId: msg.id,
    role: msg.role,
    content,
    images: msg.images,
  })
}

export function buildDisplayMessages(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
): DisplayMessage[] {
  const path = getPathToRoot(nodesById, nodeId)
  const messages: DisplayMessage[] = []

  for (let i = 0; i < path.length; i++) {
    const node = path[i]
    const isActiveNode = i === path.length - 1
    const isChildWithBranch = !isActiveNode && path[i + 1]?.branchPoint

    if (isChildWithBranch) {
      const child = path[i + 1]
      const bp = child.branchPoint!
      for (const msg of node.messages) {
        if (msg.role === 'system') continue
        if (msg.id === bp.messageId) {
          const truncated = msg.content.slice(0, bp.endOffset)
          const hasImages = (msg.images?.length ?? 0) > 0
          if (truncated.trim() || hasImages) {
            messages.push({
              nodeId: node.id,
              messageId: msg.id,
              role: msg.role,
              content: truncated,
              images: msg.images,
            })
          }
          break
        }
        pushDisplayMessage(messages, node, msg, msg.content)
      }
    } else {
      for (const msg of node.messages) {
        if (msg.role === 'system') continue
        pushDisplayMessage(messages, node, msg, msg.content)
      }
    }
  }

  return messages
}

export function buildLlmContext(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
): LlmMessage[] {
  const display = buildDisplayMessages(nodesById, nodeId)
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...display.map((m) => {
      if ((m.role === 'user' || m.role === 'assistant') && m.images?.length) {
        const text =
          m.role === 'user' ? stripImgTokensForDisplay(m.content) : m.content
        return {
          role: m.role,
          content: buildUserContentParts(text, m.images),
        }
      }
      return { role: m.role, content: m.content }
    }),
  ]
}
