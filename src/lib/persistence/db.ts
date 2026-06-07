import Dexie, { type Table } from 'dexie'
import type { ConversationState } from '@/types/graph'
import { migrateLegacyActiveRecord } from './migrate'

export interface ConversationRecord {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  payload: ConversationState
}

/** Legacy v1 shape (id fixed to 'active', no metadata) */
export interface LegacyConversationRecord {
  id: 'active'
  payload: ConversationState
}

export interface ConversationMeta {
  id: string
  title: string
  updatedAt: number
}

export class BranchGPTDatabase extends Dexie {
  conversations!: Table<ConversationRecord>

  constructor() {
    super('branchgpt')
    this.version(1).stores({ conversations: 'id' })
    this.version(2)
      .stores({ conversations: 'id, updatedAt' })
      .upgrade(async (tx) => {
        try {
          await migrateLegacyActiveRecord(tx)
        } catch (err) {
          console.error('[BranchGPT] Migration v1→v2 failed:', err)
        }
      })
  }
}

export const db = new BranchGPTDatabase()
