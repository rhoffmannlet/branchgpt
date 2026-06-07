import { describe, it, expect } from 'vitest'
import { buildUserContentParts } from './llmParts'
import { makeMessageImage, MIN_PNG_DATA_URL } from '@/test/fixtures/graph'

const IMG_A = makeMessageImage('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a.png')
const IMG_B = makeMessageImage('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b.png')

describe('buildUserContentParts (T9–T11)', () => {
  it('sin tokens: texto + todas las imágenes en orden del array', () => {
    const parts = buildUserContentParts('describe esto', [IMG_A, IMG_B])
    expect(Array.isArray(parts)).toBe(true)
    if (!Array.isArray(parts)) return
    expect(parts[0]).toEqual({ type: 'text', text: 'describe esto' })
    expect(parts[1]?.type).toBe('image_url')
    expect(parts[2]?.type).toBe('image_url')
  })

  it('sin tokens y solo imágenes: solo partes image_url', () => {
    const parts = buildUserContentParts('', [IMG_A, IMG_B])
    expect(Array.isArray(parts)).toBe(true)
    if (!Array.isArray(parts)) return
    expect(parts).toHaveLength(2)
    expect(parts.every((p) => p.type === 'image_url')).toBe(true)
  })

  it('con tokens: image_url en orden de aparición en texto', () => {
    const content = `primero @img:${IMG_B.id} luego @img:${IMG_A.id}`
    const parts = buildUserContentParts(content, [IMG_A, IMG_B])
    expect(Array.isArray(parts)).toBe(true)
    if (!Array.isArray(parts)) return
    const imageParts = parts.filter((p) => p.type === 'image_url')
    expect(imageParts).toHaveLength(2)
    if (imageParts[0]?.type === 'image_url') {
      expect(imageParts[0].image_url.url).toBe(IMG_B.dataUrl)
    }
    if (imageParts[1]?.type === 'image_url') {
      expect(imageParts[1].image_url.url).toBe(IMG_A.dataUrl)
    }
  })

  it('cada parte imagen incluye detail auto', () => {
    const parts = buildUserContentParts('', [IMG_A])
    expect(Array.isArray(parts)).toBe(true)
    if (!Array.isArray(parts)) return
    const imgPart = parts[0]
    if (imgPart?.type === 'image_url') {
      expect(imgPart.image_url.detail).toBe('auto')
      expect(imgPart.image_url.url).toBe(MIN_PNG_DATA_URL)
    }
  })
})
