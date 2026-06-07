import { describe, it, expect } from 'vitest'
import {
  insertImgToken,
  removeImgTokensForId,
  parseImgTokenIds,
  stripImgTokensForDisplay,
} from './tokens'

const UUID_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const UUID_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'

describe('tokens (T5–T8)', () => {
  it('insertImgToken añade @img:{uuid} al final sin cursor', () => {
    const result = insertImgToken('hola', UUID_A)
    expect(result).toBe(`hola @img:${UUID_A}`)
  })

  it('insertImgToken inserta en posición de cursor', () => {
    const result = insertImgToken('hola mundo', UUID_A, 4)
    expect(result).toBe(`hola @img:${UUID_A} mundo`)
  })

  it('removeImgTokensForId elimina todas las ocurrencias del id', () => {
    const content = `ver @img:${UUID_A} y @img:${UUID_A} fin`
    const result = removeImgTokensForId(content, UUID_A)
    expect(result).not.toContain(`@img:${UUID_A}`)
    expect(result).toContain('ver')
  })

  it('parseImgTokenIds devuelve ids en orden de aparición', () => {
    const content = `@img:${UUID_B} texto @img:${UUID_A}`
    expect(parseImgTokenIds(content)).toEqual([UUID_B, UUID_A])
  })

  it('stripImgTokensForDisplay oculta tokens en texto mostrado', () => {
    const content = `mira @img:${UUID_A} esto`
    expect(stripImgTokensForDisplay(content)).toBe('mira esto')
  })
})
