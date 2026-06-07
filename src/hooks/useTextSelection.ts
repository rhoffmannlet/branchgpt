import { useCallback, useEffect, useState, type RefObject } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { selectionToOffsets, type TextSelectionResult } from '@/lib/selection/offsets'

function findMessageContent(root: HTMLElement, node: Node): HTMLElement | null {
  let current: Node | null = node
  while (current && current !== root) {
    if (current instanceof HTMLElement && current.dataset.messageId) {
      return current
    }
    current = current.parentNode
  }
  return null
}

export function useTextSelection(messageListRef: RefObject<HTMLElement | null>) {
  const [selection, setSelection] = useState<TextSelectionResult | null>(null)
  const activeNodeId = useGraphStore((s) => s.activeNodeId)
  const nodesById = useGraphStore((s) => s.nodesById)

  useEffect(() => {
    const root = messageListRef.current
    if (!root) return

    const syncFromDomSelection = () => {
      const domSel = window.getSelection()
      if (!domSel || domSel.isCollapsed || domSel.rangeCount === 0) {
        setSelection(null)
        return
      }

      const range = domSel.getRangeAt(0)
      const contentEl = findMessageContent(root, range.commonAncestorContainer)
      if (!contentEl) {
        setSelection(null)
        return
      }

      const messageId = contentEl.dataset.messageId
      const nodeId = contentEl.dataset.nodeId ?? activeNodeId
      if (!messageId) {
        setSelection(null)
        return
      }

      const node = nodesById[nodeId]
      const message = node?.messages.find((m) => m.id === messageId)
      if (!message) {
        setSelection(null)
        return
      }

      const result = selectionToOffsets(contentEl, nodeId, messageId, message.content)
      setSelection(result)
    }

    document.addEventListener('selectionchange', syncFromDomSelection)
    return () => document.removeEventListener('selectionchange', syncFromDomSelection)
  }, [messageListRef, activeNodeId, nodesById])

  const clearSelection = useCallback(() => {
    setSelection(null)
    window.getSelection()?.removeAllRanges()
  }, [])

  return { selection, clearSelection }
}
