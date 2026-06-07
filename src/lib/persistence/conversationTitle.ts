import type { ConversationState } from '@/types/graph'
import { provisionalTitleFromText } from '@/lib/llm/title'

export const DEFAULT_CONVERSATION_TITLE = 'Conversación nueva'

export function isDefaultConversationTitle(title: string | undefined): boolean {
  if (!title || title === DEFAULT_CONVERSATION_TITLE) return true
  if (title.startsWith(`${DEFAULT_CONVERSATION_TITLE} `)) return true
  return false
}

function formatFallbackTitle(date = new Date()): string {
  const fecha = date.toLocaleDateString('es', { day: '2-digit', month: 'short' })
  return `${DEFAULT_CONVERSATION_TITLE} ${fecha}`
}

function findFirstUserMessage(state: ConversationState): string | null {
  const { nodesById, rootId } = state
  const visited = new Set<string>()
  const queue: string[] = [rootId]

  while (queue.length > 0) {
    const nodeId = queue.shift()!
    if (visited.has(nodeId)) continue
    visited.add(nodeId)

    const node = nodesById[nodeId]
    if (!node) continue

    for (const msg of node.messages) {
      if (msg.role === 'user' && msg.content.trim()) {
        return msg.content
      }
    }

    for (const child of Object.values(nodesById)) {
      if (child.parentId === nodeId && !visited.has(child.id)) {
        queue.push(child.id)
      }
    }
  }

  return null
}

export function deriveConversationTitle(
  state: ConversationState,
  existingTitle?: string,
): string {
  if (existingTitle && !isDefaultConversationTitle(existingTitle)) {
    return existingTitle
  }

  const root = state.nodesById[state.rootId]
  if (root?.title && root.title !== 'Raíz') {
    return root.title
  }

  const firstUser = findFirstUserMessage(state)
  if (firstUser) {
    return provisionalTitleFromText(firstUser, 40)
  }

  return formatFallbackTitle()
}

export function importConversationTitle(state: ConversationState): string {
  const derived = deriveConversationTitle(state)
  if (!isDefaultConversationTitle(derived)) {
    return derived
  }
  const fecha = new Date().toLocaleDateString('es', { day: '2-digit', month: 'short' })
  return `Importada ${fecha}`
}
