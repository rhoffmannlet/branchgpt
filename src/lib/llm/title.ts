export const DEFAULT_BRANCH_TITLE = 'Nueva rama'

export function provisionalTitleFromText(text: string, maxLen = 50): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return DEFAULT_BRANCH_TITLE
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, maxLen - 1)}…`
}

export function sanitizeGeneratedTitle(raw: string | undefined): string | null {
  if (!raw) return null

  let cleaned = raw.trim()
  cleaned = cleaned.replace(/^\*\*(.+)\*\*$/s, '$1').replace(/\*\*/g, '')
  cleaned = cleaned.replace(/^["'«]+|["'»]+$/g, '').replace(/[.!?]+$/g, '').trim()

  return cleaned || null
}

export function isPlaceholderTitle(title: string | undefined): boolean {
  return !title || title === DEFAULT_BRANCH_TITLE
}
