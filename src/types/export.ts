import type { ConversationState } from './graph'

export interface ExportPayload {
  schemaVersion: 1 | 2
  exportedAt: string
  conversation: ConversationState
}
