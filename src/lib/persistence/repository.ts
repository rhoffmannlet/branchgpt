import type { ConversationState } from '@/types/graph'
import { generateId } from '@/lib/utils/id'
import { db, type ConversationMeta, type ConversationRecord } from './db'
import {
  DEFAULT_CONVERSATION_TITLE,
  deriveConversationTitle,
  isDefaultConversationTitle,
} from './conversationTitle'

export type { ConversationMeta, ConversationRecord }

export async function listConversations(): Promise<ConversationMeta[]> {
  const records = await db.conversations.orderBy('updatedAt').reverse().toArray()
  return records.map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))
}

export async function loadConversation(id: string): Promise<ConversationState | null> {
  const record = await db.conversations.get(id)
  return record?.payload ?? null
}

export async function getConversationRecord(
  id: string,
): Promise<ConversationRecord | undefined> {
  return db.conversations.get(id)
}

export async function saveConversation(
  id: string,
  state: ConversationState,
  opts?: { title?: string },
): Promise<void> {
  const existing = await db.conversations.get(id)
  const now = Date.now()

  let title: string
  if (opts?.title !== undefined) {
    title = opts.title
  } else if (existing && !isDefaultConversationTitle(existing.title)) {
    title = existing.title
  } else {
    title = deriveConversationTitle(state, existing?.title)
  }

  await db.conversations.put({
    id,
    title,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    payload: { ...state, updatedAt: now },
  })
}

export async function createConversation(
  state: ConversationState,
  title?: string,
): Promise<string> {
  const id = generateId()
  const now = Date.now()
  const resolvedTitle = title ?? deriveConversationTitle(state)

  await db.conversations.put({
    id,
    title: resolvedTitle,
    createdAt: now,
    updatedAt: now,
    payload: { ...state, updatedAt: now },
  })

  return id
}

export async function deleteConversation(id: string): Promise<void> {
  await db.conversations.delete(id)
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const existing = await db.conversations.get(id)
  if (!existing) return

  await db.conversations.put({
    ...existing,
    title: title.trim() || DEFAULT_CONVERSATION_TITLE,
    updatedAt: Date.now(),
  })
}

/** @deprecated Use deleteConversation — kept for test cleanup compatibility */
export async function clearConversation(): Promise<void> {
  await db.conversations.clear()
}
