import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MessageInput } from './MessageInput'
import { makeMessageImage } from '@/test/fixtures/graph'

const setChatMode = vi.fn()

const mockState = {
  draftInput: '',
  draftImages: [] as ReturnType<typeof makeMessageImage>[],
  setDraftInput: vi.fn(),
  addDraftImages: vi.fn(),
  removeDraftImage: vi.fn(),
  isStreaming: false,
  chatMode: 'chat' as 'chat' | 'image',
  setChatMode,
}

vi.mock('@/stores/graphStore', () => ({
  useGraphStore: (selector: (s: typeof mockState) => unknown) => selector(mockState),
}))

vi.mock('@/lib/llm/config', () => ({
  isApiKeyConfigured: () => true,
  isImageGenConfigured: () => true,
}))

describe('MessageInput (T23, T25–T27)', () => {
  it('habilita Enviar con draftImages y texto vacío', () => {
    mockState.draftInput = ''
    mockState.draftImages = [makeMessageImage('ffffffff-ffff-ffff-ffff-ffffffffffff')]
    mockState.chatMode = 'chat'

    render(<MessageInput onSend={vi.fn()} />)

    const submit = screen.getByRole('button', { name: 'Enviar' })
    expect(submit).not.toBeDisabled()
  })

  it('T25: selector cambia chatMode y placeholder modo imagen', () => {
    mockState.draftInput = ''
    mockState.draftImages = []
    mockState.chatMode = 'image'

    render(<MessageInput onSend={vi.fn()} />)

    expect(screen.getByPlaceholderText('Describe la imagen a generar…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Generar' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Chat' }))
    expect(setChatMode).toHaveBeenCalledWith('chat')
  })

  it('T26: modo imagen habilita envío con solo texto', () => {
    mockState.draftInput = 'hazlo más oscuro'
    mockState.draftImages = []
    mockState.chatMode = 'image'

    render(<MessageInput onSend={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Generar' })).not.toBeDisabled()
  })

  it('T27: modo chat mantiene etiqueta Enviar', () => {
    mockState.draftInput = 'hola'
    mockState.draftImages = []
    mockState.chatMode = 'chat'

    render(<MessageInput onSend={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Enviar' })).toBeInTheDocument()
  })
})
