import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import Dexie from 'dexie'
import { usePersistence } from './usePersistence'
import { useGraphStore } from '@/stores/graphStore'
import { db } from '@/lib/persistence/db'
import {
  createConversation,
  loadConversation,
  clearConversation,
} from '@/lib/persistence/repository'
import { makeMessage, makeNode } from '@/test/fixtures/graph'
import type { ConversationState } from '@/types/graph'

function resetStore(state?: ConversationState) {
  useGraphStore.setState({
    nodesById: {},
    rootId: '',
    activeNodeId: '',
    draftInput: '',
    draftImages: [],
    chatMode: 'chat',
    isStreaming: false,
    titleGeneratedFor: new Set(),
    hydrated: false,
  })
  if (state) {
    useGraphStore.getState().hydrate(state)
  } else {
    useGraphStore.getState().initConversation()
  }
}

describe('usePersistence (T41)', () => {
  let idA: string
  let idB: string
  let stateA: ConversationState
  let stateB: ConversationState

  beforeEach(async () => {
    await db.delete()
    await db.open()

    const rootA = 'persist-a'
    stateA = {
      schemaVersion: 2,
      rootId: rootA,
      activeNodeId: rootA,
      updatedAt: 1,
      nodesById: {
        [rootA]: makeNode(rootA, null, [makeMessage('pa1', 'user', 'conv A')], { title: 'Raíz' }),
      },
    }
    const rootB = 'persist-b'
    stateB = {
      schemaVersion: 2,
      rootId: rootB,
      activeNodeId: rootB,
      updatedAt: 1,
      nodesById: {
        [rootB]: makeNode(rootB, null, [makeMessage('pb1', 'user', 'conv B')], { title: 'Raíz' }),
      },
    }

    idA = await createConversation(stateA)
    idB = await createConversation(stateB)
    resetStore(stateA)
  })

  afterEach(async () => {
    await clearConversation()
    await db.close()
    await Dexie.delete('branchgpt')
  })

  it('T41: tras switch rápido el save debounced no escribe en id anterior', async () => {
    const { rerender } = renderHook(({ id }) => usePersistence(id), {
      initialProps: { id: idA },
    })

    act(() => {
      const { rootId } = useGraphStore.getState()
      useGraphStore.getState().appendMessage(rootId, 'user', 'cambio pendiente A')
    })

    resetStore(stateB)
    rerender({ id: idB })

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700))
    })

    const loadedA = await loadConversation(idA)
    const msgsA = loadedA!.nodesById[stateA.rootId].messages
    expect(msgsA).toHaveLength(1)
    expect(msgsA[0].content).toBe('conv A')

    const loadedB = await loadConversation(idB)
    expect(loadedB!.nodesById[stateB.rootId].messages[0].content).toBe('conv B')
  })
})
