import { describe, it, expect } from 'vitest'
import {
  provisionalTitleFromText,
  sanitizeGeneratedTitle,
  isPlaceholderTitle,
} from './title'

describe('provisionalTitleFromText', () => {
  it('usa el texto seleccionado como título provisional', () => {
    expect(provisionalTitleFromText('  ramificación   git  ')).toBe('ramificación git')
  })

  it('trunca títulos largos', () => {
    const long = 'a'.repeat(60)
    expect(provisionalTitleFromText(long).endsWith('…')).toBe(true)
  })
})

describe('sanitizeGeneratedTitle', () => {
  it('limpia markdown y comillas', () => {
    expect(sanitizeGeneratedTitle('**Ramas en Git**')).toBe('Ramas en Git')
    expect(sanitizeGeneratedTitle('"Mi título."')).toBe('Mi título')
  })
})

describe('isPlaceholderTitle', () => {
  it('detecta títulos por defecto', () => {
    expect(isPlaceholderTitle('Nueva rama')).toBe(true)
    expect(isPlaceholderTitle('Ramas Git')).toBe(false)
  })
})
