import { describe, it, expect } from 'vitest'
import { createBranchNode } from './branch'

describe('createBranchNode (T6)', () => {
  it('crea hijo con branchPoint y parentId correctos', () => {
    const branchPoint = {
      messageId: 'msg-1',
      startOffset: 2,
      endOffset: 8,
      selectedText: 'selección',
    }

    const node = createBranchNode({
      parentId: 'parent-1',
      branchPoint,
      position: { x: 100, y: 200 },
    })

    expect(node.parentId).toBe('parent-1')
    expect(node.branchPoint).toEqual(branchPoint)
    expect(node.messages).toEqual([])
    expect(node.title).toBe('selección')
    expect(node.position).toEqual({ x: 100, y: 200 })
    expect(node.id).toBeTruthy()
  })
})
