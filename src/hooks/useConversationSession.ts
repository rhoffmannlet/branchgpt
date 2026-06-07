import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { ConversationState } from '@/types/graph'
import { useGraphStore } from '@/stores/graphStore'
import { db } from '@/lib/persistence/db'
import {
  createConversation,
  deleteConversation as deleteConversationRecord,
  listConversations,
  loadConversation,
  renameConversation as renameConversationRecord,
  saveConversation,
  type ConversationMeta,
} from '@/lib/persistence/repository'
import {
  getLastActiveConversationId,
  setLastActiveConversationId,
} from '@/lib/persistence/activeConversation'
import { importConversationTitle } from '@/lib/persistence/conversationTitle'

export interface UseConversationSessionResult {
  activeId: string | null
  activeTitle: string
  conversations: ConversationMeta[]
  isBootstrapping: boolean
  isStreamingBlocked: boolean

  createNewChat: () => Promise<void>
  switchConversation: (id: string) => Promise<void>
  deleteConversation: (id: string) => Promise<void>
  renameConversation: (id: string, title: string) => Promise<void>
  importReplaceActive: (state: ConversationState) => Promise<void>
  importAsNew: (state: ConversationState) => Promise<void>
  refreshList: () => Promise<void>
}

export function useConversationSession(
  flushSaveRef: MutableRefObject<(() => Promise<void>) | null>,
): UseConversationSessionResult {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [conversations, setConversations] = useState<ConversationMeta[]>([])
  const [isBootstrapping, setIsBootstrapping] = useState(true)
  const bootDone = useRef(false)

  const isStreaming = useGraphStore((s) => s.isStreaming)
  const initConversation = useGraphStore((s) => s.initConversation)
  const hydrate = useGraphStore((s) => s.hydrate)
  const getConversationState = useGraphStore((s) => s.getConversationState)

  const refreshList = useCallback(async () => {
    const list = await listConversations()
    setConversations(list)
  }, [])

  const flushSave = useCallback(async () => {
    if (flushSaveRef.current) {
      await flushSaveRef.current()
    }
  }, [flushSaveRef])

  const activateConversation = useCallback(
    async (id: string, state: ConversationState) => {
      hydrate(state)
      setActiveId(id)
      setLastActiveConversationId(id)
      await refreshList()
    },
    [hydrate, refreshList],
  )

  useEffect(() => {
    if (bootDone.current) return
    bootDone.current = true

    const boot = async () => {
      try {
        await db.open()

        const list = await listConversations()
        const lastId = getLastActiveConversationId()

        if (lastId && list.some((c) => c.id === lastId)) {
          const state = await loadConversation(lastId)
          if (state) {
            await activateConversation(lastId, state)
            setIsBootstrapping(false)
            return
          }
        }

        if (list.length > 0) {
          const mostRecent = list[0]
          const state = await loadConversation(mostRecent.id)
          if (state) {
            await activateConversation(mostRecent.id, state)
            setIsBootstrapping(false)
            return
          }
        }

        initConversation()
        const newId = await createConversation(getConversationState())
        setActiveId(newId)
        setLastActiveConversationId(newId)
        await refreshList()
      } catch (err) {
        console.error('[BranchGPT] Boot failed:', err)
        initConversation()
        try {
          const newId = await createConversation(getConversationState())
          setActiveId(newId)
          setLastActiveConversationId(newId)
          await refreshList()
        } catch {
          // last resort: in-memory only
        }
      } finally {
        setIsBootstrapping(false)
      }
    }

    void boot()
  }, [activateConversation, getConversationState, initConversation, refreshList])

  const createNewChat = useCallback(async () => {
    if (useGraphStore.getState().isStreaming) return

    await flushSave()
    initConversation()
    const newId = await createConversation(getConversationState())
    setActiveId(newId)
    setLastActiveConversationId(newId)
    await refreshList()
  }, [flushSave, initConversation, getConversationState, refreshList])

  const switchConversation = useCallback(
    async (id: string) => {
      if (useGraphStore.getState().isStreaming) return
      if (id === activeId) return

      await flushSave()
      const state = await loadConversation(id)
      if (!state) return

      await activateConversation(id, state)
    },
    [activeId, flushSave, activateConversation],
  )

  const deleteConversation = useCallback(
    async (id: string) => {
      if (useGraphStore.getState().isStreaming) return

      const isActive = id === activeId
      await deleteConversationRecord(id)

      if (!isActive) {
        await refreshList()
        return
      }

      const remaining = await listConversations()
      if (remaining.length > 0) {
        const next = remaining[0]
        const state = await loadConversation(next.id)
        if (state) {
          await activateConversation(next.id, state)
          return
        }
      }

      initConversation()
      const newId = await createConversation(getConversationState())
      setActiveId(newId)
      setLastActiveConversationId(newId)
      await refreshList()
    },
    [activeId, activateConversation, flushSave, getConversationState, initConversation, refreshList],
  )

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      await renameConversationRecord(id, title)
      await refreshList()
    },
    [refreshList],
  )

  const importReplaceActive = useCallback(
    async (state: ConversationState) => {
      if (!activeId) return

      hydrate(state)
      await saveConversation(activeId, state)
      await refreshList()
    },
    [activeId, hydrate, refreshList],
  )

  const importAsNew = useCallback(
    async (state: ConversationState) => {
      if (useGraphStore.getState().isStreaming) return

      await flushSave()
      const title = importConversationTitle(state)
      const newId = await createConversation(state, title)
      await activateConversation(newId, state)
    },
    [activateConversation, flushSave],
  )

  const activeTitle =
    conversations.find((c) => c.id === activeId)?.title ?? 'Conversación nueva'

  return {
    activeId,
    activeTitle,
    conversations,
    isBootstrapping,
    isStreamingBlocked: isStreaming,
    createNewChat,
    switchConversation,
    deleteConversation,
    renameConversation,
    importReplaceActive,
    importAsNew,
    refreshList,
  }
}
