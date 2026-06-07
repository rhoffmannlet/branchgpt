import { describe, it, expect } from 'vitest'
import { canDeleteNode, canDeleteMessage } from './integrity'
import { makeMessage, makeNode } from '@/test/fixtures/graph'

describe('canDeleteNode (T4)', () => {
  const rootId = 'root'
  const childId = 'child'
  const leafId = 'leaf'

  const nodesById = {
    [rootId]: makeNode(rootId, null),
    [childId]: makeNode(childId, rootId, [], {
      branchPoint: {
        messageId: 'm1',
        startOffset: 0,
        endOffset: 1,
        selectedText: 'x',
      },
    }),
    [leafId]: makeNode(leafId, childId),
  }

  it('retorna false si el nodo tiene hijos', () => {
    expect(canDeleteNode(nodesById, childId, rootId)).toBe(false)
  })

  it('retorna true si el nodo es hoja', () => {
    expect(canDeleteNode(nodesById, leafId, rootId)).toBe(true)
  })

  it('retorna false para la raíz', () => {
    expect(canDeleteNode(nodesById, rootId, rootId)).toBe(false)
  })
})

describe('canDeleteMessage (T5)', () => {
  const rootId = 'root'
  const anchorId = 'anchor-msg'
  const lastId = 'last-msg'

  const nodesById = {
    [rootId]: makeNode(rootId, null, [
      makeMessage(anchorId, 'assistant', 'ancla'),
      makeMessage(lastId, 'user', 'último'),
    ]),
    child: makeNode('child', rootId, [], {
      branchPoint: {
        messageId: anchorId,
        startOffset: 0,
        endOffset: 5,
        selectedText: 'ancla',
      },
    }),
  }

  it('retorna false si el mensaje es ancla de un hijo', () => {
    expect(canDeleteMessage(nodesById, rootId, anchorId)).toBe(false)
  })

  it('retorna true solo para el último mensaje no ancla', () => {
    expect(canDeleteMessage(nodesById, rootId, lastId)).toBe(true)
  })
})
