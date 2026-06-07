import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Dexie from 'dexie'
import { db } from './db'
import {
  loadConversation,
  saveConversation,
  clearConversation,
  createConversation,
  listConversations,
  deleteConversation,
  renameConversation,
  getConversationRecord,
} from './repository'
import type { ConversationState } from '@/types/graph'
import {
  makeMessage,
  makeMessageImage,
  makeNode,
  makeAssistantImageMessage,
} from '@/test/fixtures/graph'

function makeState(): ConversationState {
  const rootId = 'repo-root'
  const img = makeMessageImage('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee')
  return {
    schemaVersion: 2,
    rootId,
    activeNodeId: rootId,
    updatedAt: 999,
    nodesById: {
      [rootId]: makeNode(
        rootId,
        null,
        [makeMessage('rm1', 'user', 'persistido', [img])],
        { title: 'Raíz' },
      ),
    },
  }
}

describe('Dexie repository (T15)', () => {
  let conversationId: string

  beforeEach(async () => {
    await db.delete()
    await db.open()
    conversationId = await createConversation(makeState())
  })

  afterEach(async () => {
    await clearConversation()
    await db.close()
    await Dexie.delete('branchgpt')
  })

  it('save + load restaura conversación idéntica', async () => {
    const state = makeState()
    await saveConversation(conversationId, state)

    const loaded = await loadConversation(conversationId)

    expect(loaded).not.toBeNull()
    expect(loaded!.schemaVersion).toBe(state.schemaVersion)
    expect(loaded!.rootId).toBe(state.rootId)
    expect(loaded!.activeNodeId).toBe(state.activeNodeId)
    expect(loaded!.nodesById).toEqual(state.nodesById)
    expect(loaded!.nodesById[state.rootId].messages[0].images).toHaveLength(1)
  })

  it('load retorna null sin datos guardados', async () => {
    await clearConversation()
    const loaded = await loadConversation('nonexistent-id')
    expect(loaded).toBeNull()
  })

  it('T31: roundtrip Dexie con assistant images', async () => {
    const rootId = 'repo-asst'
    const state: ConversationState = {
      schemaVersion: 2,
      rootId,
      activeNodeId: rootId,
      updatedAt: 1,
      nodesById: {
        [rootId]: makeNode(rootId, null, [
          makeAssistantImageMessage('a1', 'Imagen generada', 'dexie-asst-img'),
        ]),
      },
    }
    const id = await createConversation(state)
    const loaded = await loadConversation(id)
    const img = loaded?.nodesById[rootId].messages[0].images?.[0]
    expect(img?.id).toBe('dexie-asst-img')
    expect(img?.dataUrl).toBeTruthy()
  })

  it('T36: listConversations retorna metadatos sin payload, orden updatedAt desc', async () => {
    await clearConversation()
    const stateA = makeState()
    const stateB: ConversationState = {
      ...makeState(),
      rootId: 'repo-root-b',
      activeNodeId: 'repo-root-b',
      nodesById: {
        'repo-root-b': makeNode('repo-root-b', null, [makeMessage('bm1', 'user', 'otra')], {
          title: 'Raíz',
        }),
      },
    }
    const idA = await createConversation(stateA)
    const idB = await createConversation(stateB)
    await db.conversations.update(idA, { updatedAt: 100 })
    await db.conversations.update(idB, { updatedAt: 300 })

    const list = await listConversations()
    expect(list).toHaveLength(2)
    expect(list[0].id).toBe(idB)
    expect(list[1].id).toBe(idA)
    expect(list[0]).toHaveProperty('title')
    expect(list[0]).not.toHaveProperty('payload')
  })

  it('T37: save + load por id preserva imágenes user y assistant', async () => {
    const rootId = 'img-roundtrip'
    const userImg = makeMessageImage('user-img-1')
    const state: ConversationState = {
      schemaVersion: 2,
      rootId,
      activeNodeId: rootId,
      updatedAt: 1,
      nodesById: {
        [rootId]: makeNode(rootId, null, [
          makeMessage('um1', 'user', 'con imagen', [userImg]),
          makeAssistantImageMessage('am1', 'generada', 'asst-img-1'),
        ]),
      },
    }
    const id = await createConversation(state)
    const loaded = await loadConversation(id)
    const msgs = loaded!.nodesById[rootId].messages
    expect(msgs[0].images?.[0].id).toBe('user-img-1')
    expect(msgs[1].images?.[0].id).toBe('asst-img-1')
  })

  it('T43: renameConversation actualiza solo title y updatedAt', async () => {
    const before = await getConversationRecord(conversationId)
    const payloadBefore = before!.payload

    await renameConversation(conversationId, 'Título renombrado')
    const after = await getConversationRecord(conversationId)

    expect(after?.title).toBe('Título renombrado')
    expect(after!.updatedAt).toBeGreaterThanOrEqual(before!.updatedAt)
    expect(after?.payload).toEqual(payloadBefore)
  })

  it('T44: deleteConversation no afecta otras entradas', async () => {
    const idKeep = conversationId
    const idRemove = await createConversation({
      ...makeState(),
      rootId: 'to-delete',
      activeNodeId: 'to-delete',
      nodesById: {
        'to-delete': makeNode('to-delete', null, [], { title: 'Raíz' }),
      },
    })

    await deleteConversation(idRemove)
    expect(await loadConversation(idRemove)).toBeNull()
    expect(await loadConversation(idKeep)).not.toBeNull()
  })
})
