import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useRef } from 'react'
import Dexie from 'dexie'
import { useConversationSession } from './useConversationSession'
import { usePersistence } from './usePersistence'
import { useGraphStore } from '@/stores/graphStore'
import { useUiStore } from '@/stores/uiStore'
import { db } from '@/lib/persistence/db'
import {
  clearConversation,
  createConversation,
  loadConversation,
  saveConversation,
} from '@/lib/persistence/repository'
import { clearLastActiveConversationId } from '@/lib/persistence/activeConversation'
import { makeMessage, makeNode } from '@/test/fixtures/graph'
import type { ConversationState } from '@/types/graph'

function useSessionWithPersistence() {
  const flushSaveRef = useRef<(() => Promise<void>) | null>(null)
  const session = useConversationSession(flushSaveRef)
  const { flushSave } = usePersistence(session.activeId)
  flushSaveRef.current = flushSave
  return session
}

function resetGraphStore() {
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
}

async function waitForBoot(result: { current: ReturnType<typeof useSessionWithPersistence> }) {
  await waitFor(() => expect(result.current.isBootstrapping).toBe(false), { timeout: 5000 })
  await waitFor(() => expect(result.current.activeId).toBeTruthy())
}

describe('useConversationSession', () => {
  beforeEach(async () => {
    localStorage.clear()
    clearLastActiveConversationId()
    resetGraphStore()
    useUiStore.setState({ panelLayout: 'split', graphPanelWidth: 45 })
    await db.delete()
    await db.open()
  })

  afterEach(async () => {
    await clearConversation()
    await db.close()
    await Dexie.delete('branchgpt')
    localStorage.clear()
    resetGraphStore()
  })

  it('T39: createNewChat guarda previa y abre grafo vacío con nuevo activeId', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const prevId = result.current.activeId!
    act(() => {
      const { rootId } = useGraphStore.getState()
      useGraphStore.getState().appendMessage(rootId, 'user', 'mensaje en A')
    })

    await act(async () => {
      await result.current.createNewChat()
    })

    const newId = result.current.activeId
    expect(newId).toBeTruthy()
    expect(newId).not.toBe(prevId)
    expect(result.current.conversations).toHaveLength(2)

    const savedA = await loadConversation(prevId)
    expect(savedA!.nodesById[savedA!.rootId].messages.some((m) => m.content === 'mensaje en A')).toBe(
      true,
    )

    const { rootId, nodesById } = useGraphStore.getState()
    expect(nodesById[rootId].messages).toHaveLength(0)
  })

  it('T40: switchConversation carga payload correcto', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const idA = result.current.activeId!
    const rootB = 'switch-b'
    const stateB: ConversationState = {
      schemaVersion: 2,
      rootId: rootB,
      activeNodeId: rootB,
      updatedAt: 2,
      nodesById: {
        [rootB]: makeNode(rootB, null, [makeMessage('sb1', 'user', 'contenido B')], {
          title: 'Raíz',
        }),
      },
    }
    const idB = await createConversation(stateB)
    await act(async () => {
      await result.current.refreshList()
    })
    expect(idA).not.toBe(idB)

    await act(async () => {
      await result.current.switchConversation(idB)
    })

    expect(result.current.activeId).toBe(idB)
    const { nodesById, rootId } = useGraphStore.getState()
    expect(nodesById[rootId].messages[0].content).toBe('contenido B')
  })

  it('T45: borrar activa con otras restantes activa la más reciente', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)
    const idA = result.current.activeId!

    const rootB = 'del-b'
    const stateB: ConversationState = {
      schemaVersion: 2,
      rootId: rootB,
      activeNodeId: rootB,
      updatedAt: 1,
      nodesById: {
        [rootB]: makeNode(rootB, null, [makeMessage('db1', 'user', 'B')], { title: 'Raíz' }),
      },
    }
    const idB = await createConversation(stateB)
    await db.conversations.update(idB, { updatedAt: Date.now() + 1000 })
    await act(async () => {
      await result.current.refreshList()
    })

    await act(async () => {
      await result.current.deleteConversation(idA)
    })

    expect(result.current.activeId).toBe(idB)
    expect(result.current.conversations.some((c) => c.id === idA)).toBe(false)
  })

  it('T45b: borrar única activa crea nueva vacía', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const oldId = result.current.activeId!
    await act(async () => {
      await result.current.deleteConversation(oldId)
    })

    expect(result.current.activeId).toBeTruthy()
    expect(result.current.activeId).not.toBe(oldId)
    expect(result.current.conversations).toHaveLength(1)
    const { nodesById, rootId } = useGraphStore.getState()
    expect(nodesById[rootId].messages).toHaveLength(0)
  })

  it('T48: importReplaceActive reemplaza grafo activo en mismo id', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const activeId = result.current.activeId!
    const importRoot = 'import-root'
    const imported: ConversationState = {
      schemaVersion: 2,
      rootId: importRoot,
      activeNodeId: importRoot,
      updatedAt: 9,
      nodesById: {
        [importRoot]: makeNode(importRoot, null, [makeMessage('im1', 'user', 'importado')], {
          title: 'Raíz',
        }),
      },
    }

    await act(async () => {
      await result.current.importReplaceActive(imported)
    })

    expect(result.current.activeId).toBe(activeId)
    const saved = await loadConversation(activeId)
    expect(saved!.rootId).toBe(importRoot)
    expect(saved!.nodesById[importRoot].messages[0].content).toBe('importado')
  })

  it('T49: importAsNew crea UUID, título importado y aparece en lista', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const prevId = result.current.activeId!
    const importRoot = 'new-import'
    const imported: ConversationState = {
      schemaVersion: 2,
      rootId: importRoot,
      activeNodeId: importRoot,
      updatedAt: 9,
      nodesById: {
        [importRoot]: makeNode(
          importRoot,
          null,
          [makeMessage('ni1', 'user', 'nueva importada')],
          { title: 'Título IA import' },
        ),
      },
    }

    await act(async () => {
      await result.current.importAsNew(imported)
    })

    expect(result.current.activeId).not.toBe(prevId)
    expect(result.current.conversations.length).toBeGreaterThanOrEqual(2)
    const importedMeta = result.current.conversations.find((c) => c.id === result.current.activeId)
    expect(importedMeta?.title).toBe('Título IA import')
  })

  it('T50: tras switch resetea chatMode y drafts', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const rootB = 'volatile-b'
    const idB = await createConversation({
      schemaVersion: 2,
      rootId: rootB,
      activeNodeId: rootB,
      updatedAt: 1,
      nodesById: {
        [rootB]: makeNode(rootB, null, [], { title: 'Raíz' }),
      },
    })
    await act(async () => {
      await result.current.refreshList()
    })

    act(() => {
      useGraphStore.getState().setChatMode('image')
      useGraphStore.getState().setDraftInput('borrador')
    })

    await act(async () => {
      await result.current.switchConversation(idB)
    })

    expect(useGraphStore.getState().chatMode).toBe('chat')
    expect(useGraphStore.getState().draftInput).toBe('')
    expect(useGraphStore.getState().draftImages).toHaveLength(0)
  })

  it('T51: tras switch panelLayout global no cambia', async () => {
    const rootB = 'layout-b'
    const idB = await createConversation({
      schemaVersion: 2,
      rootId: rootB,
      activeNodeId: rootB,
      updatedAt: 1,
      nodesById: { [rootB]: makeNode(rootB, null, [], { title: 'Raíz' }) },
    })

    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    useUiStore.getState().setPanelLayout('graph-only')
    expect(useUiStore.getState().panelLayout).toBe('graph-only')

    await act(async () => {
      await result.current.switchConversation(idB)
    })

    expect(useUiStore.getState().panelLayout).toBe('graph-only')
  })

  it('T52: ramificar en A, switch a B y vuelta — árbol A intacto', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const idA = result.current.activeId!
    const { rootId } = useGraphStore.getState()
    const msgId = useGraphStore.getState().appendMessage(rootId, 'assistant', 'texto ramificable')
    const branchId = useGraphStore.getState().createBranch(rootId, {
      messageId: msgId,
      startOffset: 0,
      endOffset: 5,
      selectedText: 'texto',
    })
    useGraphStore.getState().appendMessage(branchId, 'user', 'rama hija')

    await act(async () => {
      await result.current.createNewChat()
    })
    const idB = result.current.activeId!

    await act(async () => {
      await result.current.switchConversation(idA)
    })

    const state = useGraphStore.getState()
    expect(state.nodesById[branchId]).toBeDefined()
    expect(state.nodesById[branchId].messages.some((m) => m.content === 'rama hija')).toBe(true)
    expect(result.current.activeId).toBe(idA)
    expect(idB).not.toBe(idA)
  })

  it('no-op createNewChat cuando isStreaming', async () => {
    const { result } = renderHook(() => useSessionWithPersistence())
    await waitForBoot(result)

    const idBefore = result.current.activeId
    act(() => useGraphStore.getState().setStreaming(true))

    await act(async () => {
      await result.current.createNewChat()
    })

    expect(result.current.activeId).toBe(idBefore)
  })
})
