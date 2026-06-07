import { useCallback, useEffect, useRef } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { saveConversation } from '@/lib/persistence/repository'

const DEBOUNCE_MS = 500

export function usePersistence(activeConversationId: string | null) {
  const hydrated = useGraphStore((s) => s.hydrated)
  const getConversationState = useGraphStore((s) => s.getConversationState)
  const nodesById = useGraphStore((s) => s.nodesById)
  const activeNodeId = useGraphStore((s) => s.activeNodeId)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const targetIdRef = useRef<string | null>(null)
  const activeIdRef = useRef(activeConversationId)

  activeIdRef.current = activeConversationId

  const flushSave = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const id = activeIdRef.current
    const isHydrated = useGraphStore.getState().hydrated
    if (!id || !isHydrated) return

    targetIdRef.current = null
    await saveConversation(id, useGraphStore.getState().getConversationState())
  }, [])

  useEffect(() => {
    if (!hydrated || !activeConversationId) return

    targetIdRef.current = activeConversationId

    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const saveTargetId = targetIdRef.current
      if (!saveTargetId || saveTargetId !== activeIdRef.current) return
      saveConversation(saveTargetId, getConversationState())
    }, DEBOUNCE_MS)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [nodesById, activeNodeId, hydrated, activeConversationId, getConversationState])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [activeConversationId])

  return { flushSave }
}
