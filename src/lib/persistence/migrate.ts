import type { Transaction } from 'dexie'
import type { ConversationState } from '@/types/graph'
import { generateId } from '@/lib/utils/id'
import { deriveConversationTitle } from './conversationTitle'
import { getLastActiveConversationId, setLastActiveConversationId } from './activeConversation'

interface LegacyRecord {
  id: 'active'
  payload: ConversationState
}

export async function migrateLegacyActiveRecord(tx: Transaction): Promise<void> {
  const table = tx.table('conversations')
  const legacy = (await table.get('active')) as LegacyRecord | undefined
  if (!legacy?.payload) return

  const id = generateId()
  const title = deriveConversationTitle(legacy.payload)
  const now = legacy.payload.updatedAt ?? Date.now()

  await table.put({
    id,
    title,
    createdAt: now,
    updatedAt: now,
    payload: legacy.payload,
  })
  await table.delete('active')

  if (!getLastActiveConversationId()) {
    setLastActiveConversationId(id)
  }
}
