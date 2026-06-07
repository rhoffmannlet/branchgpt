import { create } from 'zustand'
import type {
  BranchPoint,
  ConversationState,
  GraphNode,
  Message,
  MessageImage,
  MessageRole,
} from '@/types/graph'
import { createBranchNode } from '@/lib/graph/branch'
import { applyDagreLayout } from '@/lib/graph/layout'
import { canDeleteMessage, canDeleteNode } from '@/lib/graph/integrity'
import { MAX_IMAGES_PER_MESSAGE } from '@/lib/images/validation'
import { removeImgTokensForId } from '@/lib/images/tokens'
import { generateId } from '@/lib/utils/id'

export type ChatInputMode = 'chat' | 'image'

interface GraphStoreState {
  nodesById: Record<string, GraphNode>
  rootId: string
  activeNodeId: string
  draftInput: string
  draftImages: MessageImage[]
  chatMode: ChatInputMode
  isStreaming: boolean
  titleGeneratedFor: Set<string>
  hydrated: boolean

  initConversation: () => void
  setChatMode: (mode: ChatInputMode) => void
  setActiveNode: (id: string) => void
  setDraftInput: (text: string) => void
  addDraftImages: (images: MessageImage[]) => void
  removeDraftImage: (id: string) => void
  clearDraftImages: () => void
  appendMessage: (
    nodeId: string,
    role: MessageRole,
    content: string,
    images?: MessageImage[],
  ) => string
  updateMessage: (
    nodeId: string,
    messageId: string,
    patch: { content?: string; images?: MessageImage[] },
  ) => void
  updateStreamingMessage: (nodeId: string, messageId: string, content: string) => void
  finalizeStreamingMessage: (nodeId: string, messageId: string) => void
  setStreaming: (streaming: boolean) => void
  createBranch: (parentId: string, branchPoint: BranchPoint) => string
  deleteNode: (id: string) => boolean
  deleteMessage: (nodeId: string, messageId: string) => boolean
  updateNodePosition: (id: string, position: { x: number; y: number }) => void
  reorganizeGraph: () => void
  setNodeTitle: (id: string, title: string) => void
  markTitleGenerated: (id: string) => void
  shouldGenerateTitle: (id: string) => boolean
  hydrate: (state: ConversationState) => void
  replaceConversation: (state: ConversationState) => void
  getConversationState: () => ConversationState
}

function createRootNode(): GraphNode {
  const id = generateId()
  return {
    id,
    parentId: null,
    messages: [],
    title: 'Raíz',
    position: { x: 0, y: 0 },
  }
}

export const useGraphStore = create<GraphStoreState>((set, get) => ({
  nodesById: {},
  rootId: '',
  activeNodeId: '',
  draftInput: '',
  draftImages: [],
  chatMode: 'chat',
  isStreaming: false,
  titleGeneratedFor: new Set(),
  hydrated: false,

  initConversation: () => {
    const root = createRootNode()
    const positions = applyDagreLayout({ [root.id]: root }, root.id)
    root.position = positions[root.id]
    set({
      nodesById: { [root.id]: root },
      rootId: root.id,
      activeNodeId: root.id,
      draftInput: '',
      draftImages: [],
      chatMode: 'chat',
      isStreaming: false,
      titleGeneratedFor: new Set(),
      hydrated: true,
    })
  },

  setChatMode: (mode) => set({ chatMode: mode }),

  setActiveNode: (id) => {
    const { nodesById } = get()
    if (nodesById[id]) {
      set({ activeNodeId: id, draftImages: [] })
    }
  },

  setDraftInput: (text) => set({ draftInput: text }),

  addDraftImages: (images) => {
    set((state) => {
      const remaining = MAX_IMAGES_PER_MESSAGE - state.draftImages.length
      if (remaining <= 0) return state
      const toAdd = images.slice(0, remaining)
      return { draftImages: [...state.draftImages, ...toAdd] }
    })
  },

  removeDraftImage: (id) => {
    set((state) => ({
      draftImages: state.draftImages.filter((img) => img.id !== id),
      draftInput: removeImgTokensForId(state.draftInput, id),
    }))
  },

  clearDraftImages: () => set({ draftImages: [] }),

  appendMessage: (nodeId, role, content, images) => {
    const messageId = generateId()
    const message: Message = {
      id: messageId,
      role,
      content,
      createdAt: Date.now(),
      ...(images?.length ? { images: images.map((img) => ({ ...img })) } : {}),
    }
    set((state) => {
      const node = state.nodesById[nodeId]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [nodeId]: { ...node, messages: [...node.messages, message] },
        },
      }
    })
    return messageId
  },

  updateMessage: (nodeId, messageId, patch) => {
    set((state) => {
      const node = state.nodesById[nodeId]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [nodeId]: {
            ...node,
            messages: node.messages.map((m) => {
              if (m.id !== messageId) return m
              const updated = { ...m }
              if (patch.content !== undefined) updated.content = patch.content
              if (patch.images !== undefined) {
                updated.images = patch.images.map((img) => ({ ...img }))
              }
              return updated
            }),
          },
        },
      }
    })
  },

  updateStreamingMessage: (nodeId, messageId, content) => {
    set((state) => {
      const node = state.nodesById[nodeId]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [nodeId]: {
            ...node,
            messages: node.messages.map((m) =>
              m.id === messageId ? { ...m, content } : m,
            ),
          },
        },
      }
    })
  },

  finalizeStreamingMessage: (_nodeId, _messageId) => {
    // content already updated via deltas
  },

  setStreaming: (streaming) => set({ isStreaming: streaming }),

  createBranch: (parentId, branchPoint) => {
    const { nodesById } = get()
    const parent = nodesById[parentId]
    if (!parent) return ''

    const siblingCount = Object.values(nodesById).filter((n) => n.parentId === parentId).length
    const newNode = createBranchNode({
      parentId,
      branchPoint,
      position: {
        x: (parent.position?.x ?? 0) + 220,
        y: (parent.position?.y ?? 0) + siblingCount * 100,
      },
    })

    set((state) => ({
      nodesById: { ...state.nodesById, [newNode.id]: newNode },
      activeNodeId: newNode.id,
      draftInput: branchPoint.selectedText,
      draftImages: [],
    }))

    return newNode.id
  },

  deleteNode: (id) => {
    const { nodesById, rootId, activeNodeId } = get()
    if (!canDeleteNode(nodesById, id, rootId)) return false

    const node = nodesById[id]
    const parentId = node.parentId ?? rootId
    const newNodes = { ...nodesById }
    delete newNodes[id]

    set({
      nodesById: newNodes,
      activeNodeId: activeNodeId === id ? parentId : activeNodeId,
    })
    return true
  },

  deleteMessage: (nodeId, messageId) => {
    const { nodesById } = get()
    if (!canDeleteMessage(nodesById, nodeId, messageId)) return false

    set((state) => {
      const node = state.nodesById[nodeId]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [nodeId]: {
            ...node,
            messages: node.messages.filter((m) => m.id !== messageId),
          },
        },
      }
    })
    return true
  },

  updateNodePosition: (id, position) => {
    set((state) => {
      const node = state.nodesById[id]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [id]: { ...node, position },
        },
      }
    })
  },

  reorganizeGraph: () => {
    const { nodesById, rootId } = get()
    const positions = applyDagreLayout(nodesById, rootId)
    set((state) => {
      const updated: Record<string, GraphNode> = {}
      for (const [id, node] of Object.entries(state.nodesById)) {
        updated[id] = { ...node, position: positions[id] ?? node.position }
      }
      return { nodesById: updated }
    })
  },

  setNodeTitle: (id, title) => {
    set((state) => {
      const node = state.nodesById[id]
      if (!node) return state
      return {
        nodesById: {
          ...state.nodesById,
          [id]: { ...node, title },
        },
      }
    })
  },

  markTitleGenerated: (id) => {
    set((state) => {
      const next = new Set(state.titleGeneratedFor)
      next.add(id)
      return { titleGeneratedFor: next }
    })
  },

  shouldGenerateTitle: (id) => {
    const { nodesById, titleGeneratedFor, rootId } = get()
    if (titleGeneratedFor.has(id)) return false
    if (id === rootId) return false
    const node = nodesById[id]
    if (!node) return false
    const hasAssistant = node.messages.some((m) => m.role === 'assistant' && m.content.trim())
    const hasUser = node.messages.some((m) => m.role === 'user' && m.content.trim())
    return hasAssistant && hasUser
  },

  hydrate: (state) => {
    set({
      nodesById: state.nodesById,
      rootId: state.rootId,
      activeNodeId: state.activeNodeId,
      draftInput: '',
      draftImages: [],
      chatMode: 'chat',
      isStreaming: false,
      titleGeneratedFor: new Set(),
      hydrated: true,
    })
  },

  replaceConversation: (state) => {
    get().hydrate(state)
  },

  getConversationState: (): ConversationState => {
    const { nodesById, rootId, activeNodeId } = get()
    return {
      schemaVersion: 2,
      rootId,
      nodesById,
      activeNodeId,
      updatedAt: Date.now(),
    }
  },
}))
