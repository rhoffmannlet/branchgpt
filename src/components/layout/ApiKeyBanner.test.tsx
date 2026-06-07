import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ApiKeyBanner } from './ApiKeyBanner'

describe('ApiKeyBanner (T14)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('muestra aviso cuando no hay API key configurada', () => {
    vi.stubEnv('VITE_OPENAI_API_KEY', '')
    render(<ApiKeyBanner />)
    expect(screen.getByRole('status')).toHaveTextContent(/API key no configurada/i)
  })

  it('muestra confirmación cuando la API key está configurada', () => {
    vi.stubEnv('VITE_OPENAI_API_KEY', 'sk-test-valid-key')
    render(<ApiKeyBanner />)
    expect(screen.getByRole('status')).toHaveTextContent(/API key configurada/i)
  })
})
