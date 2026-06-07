import { describe, it, expect, beforeEach } from 'vitest'
import { selectionToOffsets } from './offsets'

describe('selectionToOffsets (T10)', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    document.body.innerHTML = ''
    container = document.createElement('div')
    container.textContent = 'Hola mundo desde markdown'
    document.body.appendChild(container)
  })

  it('mapea texto seleccionado a offsets en string conocido', () => {
    const rawContent = 'Hola mundo desde markdown'
    const textNode = container.firstChild as Text

    const range = document.createRange()
    range.setStart(textNode, 5)
    range.setEnd(textNode, 10)

    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)

    const result = selectionToOffsets(container, 'node-1', 'msg-1', rawContent)

    expect(result).not.toBeNull()
    expect(result!.nodeId).toBe('node-1')
    expect(result!.messageId).toBe('msg-1')
    expect(result!.selectedText).toBe('mundo')
    expect(result!.startOffset).toBe(5)
    expect(result!.endOffset).toBe(10)
    expect(rawContent.slice(result!.startOffset, result!.endOffset)).toBe('mundo')
  })

  it('retorna null con selección vacía', () => {
    const selection = window.getSelection()!
    selection.removeAllRanges()
    expect(selectionToOffsets(container, 'node-1', 'msg-1', 'texto')).toBeNull()
  })

  it('usa fallback cuando el DOM de markdown no coincide con offsets exactos', () => {
    const rawContent = 'Texto **negrita** final'
    container.innerHTML = '<p>Texto <strong>negrita</strong> final</p>'

    const strong = container.querySelector('strong')!.firstChild as Text
    const range = document.createRange()
    range.setStart(strong, 0)
    range.setEnd(strong, 7)

    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)

    const result = selectionToOffsets(container, 'node-2', 'msg-2', rawContent)
    expect(result).not.toBeNull()
    expect(result!.selectedText).toBe('negrita')
    expect(rawContent.slice(result!.startOffset, result!.endOffset)).toContain('negrita')
  })
})
