import { describe, it, expect, beforeEach } from 'vitest'
import {
  getLastActiveConversationId,
  setLastActiveConversationId,
  clearLastActiveConversationId,
} from './activeConversation'

describe('activeConversation (T38)', () => {
  beforeEach(() => {
    clearLastActiveConversationId()
  })

  it('roundtrip lastActiveConversationId en localStorage', () => {
    expect(getLastActiveConversationId()).toBeNull()

    const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'
    setLastActiveConversationId(id)
    expect(getLastActiveConversationId()).toBe(id)

    clearLastActiveConversationId()
    expect(getLastActiveConversationId()).toBeNull()
  })
})
