const STORAGE_KEY = 'branchgpt-last-active-conversation-id'

export function getLastActiveConversationId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function setLastActiveConversationId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // POC: ignore quota errors
  }
}

export function clearLastActiveConversationId(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // noop
  }
}
