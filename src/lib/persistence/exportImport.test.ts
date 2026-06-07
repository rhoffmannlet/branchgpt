import { describe, it, expect } from 'vitest'
import { parseImportFile } from './exportImport'
import type { ConversationState, ConversationStateV1 } from '@/types/graph'
import {
  makeMessage,
  makeMessageImage,
  makeNode,
  makeAssistantImageMessage,
} from '@/test/fixtures/graph'

function makeConversationStateV2(): ConversationState {
  const rootId = 'root-export'
  const img = makeMessageImage('dddddddd-dddd-dddd-dddd-dddddddddddd')
  return {
    schemaVersion: 2,
    rootId,
    activeNodeId: rootId,
    updatedAt: 12345,
    nodesById: {
      [rootId]: makeNode(
        rootId,
        null,
        [makeMessage('m1', 'user', `ver @img:${img.id}`, [img])],
        {
          title: 'Raíz',
          position: { x: 10, y: 20 },
        },
      ),
    },
  }
}

describe('exportImport round-trip (T8, T19–T20)', () => {
  it('preserva nodesById y normaliza schemaVersion 2 al parsear ExportPayload v2', () => {
    const original = makeConversationStateV2()
    const payload = {
      schemaVersion: 2 as const,
      exportedAt: new Date().toISOString(),
      conversation: original,
    }

    const restored = parseImportFile(JSON.stringify(payload))

    expect(restored.schemaVersion).toBe(2)
    expect(restored.rootId).toBe(original.rootId)
    expect(restored.nodesById).toEqual(original.nodesById)
    expect(restored.activeNodeId).toBe(original.activeNodeId)
    const img = restored.nodesById[original.rootId].messages[0].images?.[0]
    expect(img?.id).toBe('dddddddd-dddd-dddd-dddd-dddddddddddd')
  })

  it('import v2 preserva images id, name, dataUrl y content con tokens', () => {
    const original = makeConversationStateV2()
    const payload = {
      schemaVersion: 2 as const,
      exportedAt: new Date().toISOString(),
      conversation: original,
    }
    const restored = parseImportFile(JSON.stringify(payload))
    const msg = restored.nodesById[original.rootId].messages[0]
    expect(msg.images?.[0].dataUrl).toBeTruthy()
    expect(msg.content).toContain('@img:dddddddd-dddd-dddd-dddd-dddddddddddd')
  })

  it('acepta ConversationState directo v1 y normaliza a v2', () => {
    const rootId = 'root-v1'
    const v1: ConversationStateV1 = {
      schemaVersion: 1,
      rootId,
      activeNodeId: rootId,
      updatedAt: 1,
      nodesById: {
        [rootId]: makeNode(rootId, null, [makeMessage('m1', 'user', 'legacy')], {
          title: 'Raíz',
        }),
      },
    }
    const restored = parseImportFile(JSON.stringify(v1))
    expect(restored.schemaVersion).toBe(2)
    expect(restored.nodesById).toEqual(v1.nodesById)
  })

  it('rechaza schemaVersion no soportado', () => {
    expect(() =>
      parseImportFile(JSON.stringify({ schemaVersion: 99, nodesById: {} })),
    ).toThrow()
  })

  it('T30: export/import preserva images en mensaje assistant', () => {
    const rootId = 'root-asst'
    const original: ConversationState = {
      schemaVersion: 2,
      rootId,
      activeNodeId: rootId,
      updatedAt: 1,
      nodesById: {
        [rootId]: makeNode(rootId, null, [
          makeAssistantImageMessage('a1', 'Imagen generada', 'asst-img-id'),
        ]),
      },
    }
    const payload = {
      schemaVersion: 2 as const,
      exportedAt: new Date().toISOString(),
      conversation: original,
    }
    const restored = parseImportFile(JSON.stringify(payload))
    const img = restored.nodesById[rootId].messages[0].images?.[0]
    expect(img?.id).toBe('asst-img-id')
    expect(img?.dataUrl).toBeTruthy()
  })
})
