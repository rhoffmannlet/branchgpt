export type MessageRole = 'user' | 'assistant' | 'system'

export interface MessageImage {
  id: string
  name: string
  dataUrl: string
}

export interface Message {
  id: string
  role: MessageRole
  content: string
  createdAt: number
  images?: MessageImage[]
}

export interface BranchPoint {
  messageId: string
  startOffset: number
  endOffset: number
  selectedText: string
}

export interface GraphNode {
  id: string
  parentId: string | null
  messages: Message[]
  branchPoint?: BranchPoint
  title?: string
  position?: { x: number; y: number }
}

export interface ConversationState {
  schemaVersion: 2
  rootId: string
  nodesById: Record<string, GraphNode>
  activeNodeId: string
  updatedAt: number
}

/** Legacy v1 shape accepted on import; normalized to v2 in memory */
export interface ConversationStateV1 {
  schemaVersion: 1
  rootId: string
  nodesById: Record<string, GraphNode>
  activeNodeId: string
  updatedAt: number
}
