import { useCallback, useRef } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { buildImageGenRequest } from '@/lib/images/imageGenRequest'
import { imageEdit, imageGenerate, toMessageImage } from '@/lib/images/openaiImages'
import { isImageGenConfigured } from '@/lib/llm/config'
import type { MessageImage } from '@/types/graph'

export function useImageGen() {
  const abortRef = useRef<AbortController | null>(null)

  const sendImageRequest = useCallback(
    async (content: string, images?: MessageImage[]) => {
      const store = useGraphStore.getState()
      const trimmed = content.trim()
      const messageImages =
        images ?? (store.draftImages.length > 0 ? [...store.draftImages] : undefined)

      if ((!trimmed && !messageImages?.length) || !isImageGenConfigured()) return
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

      const controller = new AbortController()
      abortRef.current = controller

      try {
        const nodesById = useGraphStore.getState().nodesById
        const request = buildImageGenRequest(nodesById, nodeId)

        if (request.promptTruncated) {
          console.warn('Prompt de generación de imagen truncado por límite de caracteres')
        }

        const result =
          request.endpoint === 'edits'
            ? await imageEdit(request, controller.signal)
            : await imageGenerate(request, controller.signal)

        const generated = toMessageImage(result)
        let caption = trimmed || 'Imagen generada'
        if (request.promptTruncated) {
          caption = `(contexto truncado) ${caption}`
        }

        useGraphStore.getState().updateMessage(nodeId, assistantId, {
          content: caption,
          images: [generated],
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Error desconocido'
        useGraphStore.getState().updateMessage(nodeId, assistantId, {
          content: `⚠️ Error: ${message}`,
        })
      } finally {
        useGraphStore.getState().setStreaming(false)
        abortRef.current = null
      }
    },
    [],
  )

  const cancelRequest = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  return { sendImageRequest, cancelRequest }
}
