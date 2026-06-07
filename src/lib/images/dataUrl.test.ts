import { describe, it, expect } from 'vitest'
import { b64JsonToDataUrl, dataUrlToBlob } from './dataUrl'
import { MIN_PNG_DATA_URL } from '@/test/fixtures/graph'

describe('dataUrl extensions (T21–T23)', () => {
  it('T21: b64JsonToDataUrl produce data URL válido', () => {
    const url = b64JsonToDataUrl('abc123', 'image/png')
    expect(url).toBe('data:image/png;base64,abc123')
  })

  it('T22: dataUrlToBlob roundtrip con PNG mínimo', () => {
    const blob = dataUrlToBlob(MIN_PNG_DATA_URL)
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBeGreaterThan(0)
  })

  it('T23: dataUrlToBlob rechaza URL inválida', () => {
    expect(() => dataUrlToBlob('not-a-data-url')).toThrow('dataUrl inválido')
  })
})
