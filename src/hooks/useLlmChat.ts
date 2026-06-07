import { useCallback, useRef } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { buildLlmContext } from '@/lib/graph/context'
import { chatCompletionStream, generateTitleCompletion } from '@/lib/llm'
import { isApiKeyConfigured } from '@/lib/llm/config'
import type { MessageImage } from '@/types/graph'

export function useLlmChat() {
  const abortRef = useRef<AbortController | null>(null)

  const sendMessage = useCallback(async (content: string, images?: MessageImage[]) => {
    const store = useGraphStore.getState()
    const trimmed = content.trim()
    const messageImages =
      images ?? (store.draftImages.length > 0 ? [...store.draftImages] : undefined)

    if ((!trimmed && !messageImages?.length) || !isApiKeyConfigured()) return
    if (store.isStreaming) return

    const nodeId = store.activeNodeId
    store.appendMessage(
      nodeId,
      'user',
      trimmed,
      messageImages?.length ? messageImages : undefined,
    )
    store.setDraftInput('')
    store.clearDraftImages()

    const assistantId = store.appendMessage(nodeId, 'assistant', '')
    store.setStreaming(true)

    const nodesById = useGraphStore.getState().nodesById
    const context = buildLlmContext(nodesById, nodeId)
    let accumulated = ''
    const controller = new AbortController()
    abortRef.current = controller

    await chatCompletionStream(
      context,
      {
        onDelta: (delta) => {
          accumulated += delta
          useGraphStore.getState().updateStreamingMessage(nodeId, assistantId, accumulated)
        },
        onDone: async () => {
          useGraphStore.getState().setStreaming(false)
          abortRef.current = null

          const currentStore = useGraphStore.getState()
          if (currentStore.shouldGenerateTitle(nodeId)) {
            const node = currentStore.nodesById[nodeId]
            const titleMessages = node.messages
              .filter((m) => m.role !== 'system')
              .slice(-4)
              .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

            try {
              const title = await generateTitleCompletion(titleMessages)
              currentStore.setNodeTitle(nodeId, title)
              currentStore.markTitleGenerated(nodeId)
            } catch (error) {
              console.warn('No se pudo generar título con IA:', error)
            }
          }
        },
        onError: (error) => {
          useGraphStore.getState().setStreaming(false)
          useGraphStore
            .getState()
            .updateStreamingMessage(
              nodeId,
              assistantId,
              `⚠️ Error: ${error.message}`,
            )
          abortRef.current = null
        },
      },
      controller.signal,
    )
  }, [])

  const cancelStream = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  return { sendMessage, cancelStream }
}
