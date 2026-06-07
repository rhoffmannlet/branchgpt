import { describe, it, expect } from 'vitest'
import { applyDagreLayout } from './layout'
import { makeNode } from '@/test/fixtures/graph'

describe('applyDagreLayout (T7)', () => {
  it('asigna posiciones distintas a todos los nodos', () => {
    const rootId = 'r'
    const c1 = 'c1'
    const c2 = 'c2'

    const nodesById = {
      [rootId]: makeNode(rootId, null),
      [c1]: makeNode(c1, rootId),
      [c2]: makeNode(c2, rootId),
    }

    const positions = applyDagreLayout(nodesById, rootId)
    const coords = Object.values(positions).map((p) => `${p.x},${p.y}`)
    const unique = new Set(coords)

    expect(Object.keys(positions)).toHaveLength(3)
    expect(unique.size).toBe(3)
  })
})
