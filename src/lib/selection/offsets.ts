export interface TextSelectionResult {
  nodeId: string
  messageId: string
  selectedText: string
  startOffset: number
  endOffset: number
}

export function selectionToOffsets(
  container: HTMLElement,
  nodeId: string,
  messageId: string,
  rawContent: string,
): TextSelectionResult | null {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null

  const range = selection.getRangeAt(0)
  if (!container.contains(range.commonAncestorContainer)) return null

  const selectedText = selection.toString()
  if (!selectedText.trim()) return null

  const startOffset = getOffsetInRawContent(container, range.startContainer, range.startOffset, rawContent)
  const endOffset = getOffsetInRawContent(container, range.endContainer, range.endOffset, rawContent)

  if (startOffset === null || endOffset === null || startOffset >= endOffset) {
    return findSelectionInRawContent(nodeId, messageId, selectedText, rawContent)
  }

  const slice = rawContent.slice(startOffset, endOffset)
  if (slice !== selectedText && normalizeWhitespace(slice) !== normalizeWhitespace(selectedText)) {
    const fallback = findSelectionInRawContent(
      nodeId,
      messageId,
      selectedText,
      rawContent,
      Math.max(0, startOffset - 20),
    )
    if (fallback) return fallback
  }

  return { nodeId, messageId, selectedText, startOffset, endOffset }
}

function findSelectionInRawContent(
  nodeId: string,
  messageId: string,
  selectedText: string,
  rawContent: string,
  fromIndex = 0,
): TextSelectionResult | null {
  const trimmed = selectedText.trim()
  if (!trimmed) return null

  let index = rawContent.indexOf(trimmed, fromIndex)
  if (index === -1 && fromIndex > 0) {
    index = rawContent.indexOf(trimmed)
  }
  if (index === -1) {
    const normalizedNeedle = normalizeWhitespace(trimmed)
    const normalizedHaystack = normalizeWhitespace(rawContent)
    const normalizedIndex = normalizedHaystack.indexOf(normalizedNeedle)
    if (normalizedIndex === -1) return null
    index = mapNormalizedIndexToRaw(rawContent, normalizedIndex)
    if (index === -1) return null
  }

  return {
    nodeId,
    messageId,
    selectedText,
    startOffset: index,
    endOffset: index + trimmed.length,
  }
}

function mapNormalizedIndexToRaw(rawContent: string, normalizedIndex: number): number {
  let rawIdx = 0
  let normIdx = 0
  while (rawIdx < rawContent.length && normIdx < normalizedIndex) {
    if (/\s/.test(rawContent[rawIdx]!)) {
      while (rawIdx < rawContent.length && /\s/.test(rawContent[rawIdx]!)) rawIdx++
      normIdx++
      continue
    }
    rawIdx++
    normIdx++
  }
  return rawIdx <= rawContent.length ? rawIdx : -1
}

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

function getOffsetInRawContent(
  container: HTMLElement,
  node: Node,
  offset: number,
  rawContent: string,
): number | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let accumulated = 0
  let textNode: Node | null

  while ((textNode = walker.nextNode())) {
    const len = textNode.textContent?.length ?? 0
    if (textNode === node) {
      return accumulated + offset
    }
    accumulated += len
  }

  if (accumulated === rawContent.length) return accumulated
  return accumulated <= rawContent.length ? accumulated : null
}
