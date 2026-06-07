import { describe, it, expect, vi, afterEach } from 'vitest'
import type { ConversationState } from '@/types/graph'
import { deriveConversationTitle, isDefaultConversationTitle } from './conversationTitle'
import { makeMessage, makeNode } from '@/test/fixtures/graph'

function makeState(
  rootTitle: string,
  messages: ReturnType<typeof makeMessage>[] = [],
): ConversationState {
  const rootId = 'title-root'
  return {
    schemaVersion: 2,
    rootId,
    activeNodeId: rootId,
    updatedAt: 1,
    nodesById: {
      [rootId]: makeNode(rootId, null, messages, { title: rootTitle }),
    },
  }
}

describe('deriveConversationTitle (T42)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('prioriza título IA del nodo raíz', () => {
    const state = makeState('Tema generado por IA')
    expect(deriveConversationTitle(state)).toBe('Tema generado por IA')
  })

  it('usa primer mensaje user (~40 chars) si raíz es placeholder', () => {
    const longText = 'Este es un mensaje de usuario bastante largo para truncar'
    const state = makeState('Raíz', [makeMessage('u1', 'user', longText)])
    const title = deriveConversationTitle(state)
    expect(title.length).toBeLessThanOrEqual(41)
    expect(title.startsWith('Este es un mensaje')).toBe(true)
  })

  it('fallback con fecha corta si no hay título ni mensaje user', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-06-06T12:00:00'))

    const state = makeState('Raíz')
    expect(deriveConversationTitle(state)).toMatch(/^Conversación nueva /)
  })

  it('no sobrescribe título manual existente', () => {
    const state = makeState('Raíz', [makeMessage('u1', 'user', 'hola')])
    expect(deriveConversationTitle(state, 'Mi título manual')).toBe('Mi título manual')
    expect(isDefaultConversationTitle('Mi título manual')).toBe(false)
  })
})
