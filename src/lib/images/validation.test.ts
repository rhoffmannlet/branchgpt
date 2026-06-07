import { describe, it, expect } from 'vitest'
import {
  validateImageFile,
  canAddMoreImages,
  MAX_IMAGE_BYTES,
} from './validation'

function makeFile(type: string, size: number, name = 'test.bin'): File {
  const blob = new Blob([new Uint8Array(size)], { type })
  return new File([blob], name, { type })
}

describe('validateImageFile (T1–T3)', () => {
  it('acepta JPEG, PNG, WebP y GIF', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/gif']) {
      const result = validateImageFile(makeFile(type, 100))
      expect(result.ok).toBe(true)
    }
  })

  it('rechaza MIME no imagen con razón clara', () => {
    const result = validateImageFile(makeFile('application/pdf', 100, 'doc.pdf'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toMatch(/JPEG|PNG|WebP|GIF/i)
    }
  })

  it('rechaza archivo mayor a 5 MB', () => {
    const result = validateImageFile(makeFile('image/png', MAX_IMAGE_BYTES + 1))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toMatch(/5 MB/i)
    }
  })
})

describe('canAddMoreImages (T4)', () => {
  it('impide superar 5 imágenes en total', () => {
    expect(canAddMoreImages(4, 1)).toBe(true)
    expect(canAddMoreImages(5, 1)).toBe(false)
    expect(canAddMoreImages(3, 3)).toBe(false)
  })
})
