import { describe, it, expect, afterEach } from 'vitest'
import Dexie, { type Table } from 'dexie'
import type { ConversationState } from '@/types/graph'
import { BranchGPTDatabase } from './db'
import { makeMessage, makeNode } from '@/test/fixtures/graph'
import {
  getLastActiveConversationId,
  clearLastActiveConversationId,
} from './activeConversation'

function makeLegacyState(): ConversationState {
  const rootId = 'legacy-root'
  return {
    schemaVersion: 2,
    rootId,
    activeNodeId: rootId,
    updatedAt: 42_000,
    nodesById: {
      [rootId]: makeNode(rootId, null, [makeMessage('lm1', 'user', 'dato legacy')], {
        title: 'Raíz',
      }),
    },
  }
}

describe('migrateLegacyActiveRecord (T35)', () => {
  afterEach(async () => {
    clearLastActiveConversationId()
    await Dexie.delete('branchgpt')
  })

  it('migra registro active a UUID con mismo payload y elimina active', async () => {
    const legacyState = makeLegacyState()

    class V1Database extends Dexie {
      conversations!: Table<{ id: string; payload: ConversationState }>
      constructor() {
        super('branchgpt')
        this.version(1).stores({ conversations: 'id' })
      }
    }

    const v1 = new V1Database()
    await v1.open()
    await v1.conversations.put({ id: 'active', payload: legacyState })
    await v1.close()

    const v2 = new BranchGPTDatabase()
    await v2.open()

    const activeRecord = await v2.conversations.get('active')
    expect(activeRecord).toBeUndefined()

    const migrated = await v2.conversations.toArray()
    expect(migrated).toHaveLength(1)
    expect(migrated[0].id).not.toBe('active')
    expect(migrated[0].payload).toEqual(legacyState)
    expect(migrated[0].title).toBeTruthy()

    expect(getLastActiveConversationId()).toBe(migrated[0].id)

    await v2.close()
  })
})
