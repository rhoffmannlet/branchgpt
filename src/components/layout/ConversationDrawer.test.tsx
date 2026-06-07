import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ConversationDrawer } from './ConversationDrawer'
import type { ConversationMeta } from '@/lib/persistence/repository'

const conversations: ConversationMeta[] = [
  { id: 'conv-1', title: 'Primera conversación', updatedAt: new Date('2025-06-06T14:30:00').getTime() },
  { id: 'conv-2', title: 'Segunda conversación', updatedAt: new Date('2025-06-05T10:00:00').getTime() },
]

const defaultProps = {
  open: true,
  conversations,
  activeId: 'conv-1',
  isStreamingBlocked: false,
  onClose: vi.fn(),
  onNewChat: vi.fn(),
  onSelect: vi.fn(),
  onRename: vi.fn(),
  onDelete: vi.fn(),
}

describe('ConversationDrawer (T46–T47)', () => {
  it('T46: lista renderiza títulos, fechas e ítem activo marcado', () => {
    render(<ConversationDrawer {...defaultProps} />)

    expect(screen.getByText('Primera conversación')).toBeInTheDocument()
    expect(screen.getByText('Segunda conversación')).toBeInTheDocument()

    const activeItem = document.querySelector('.conversation-list-item.is-active')
    expect(activeItem).toBeTruthy()
    expect(activeItem?.textContent).toContain('Primera conversación')

    const items = document.querySelectorAll('.conversation-list-item')
    expect(items).toHaveLength(2)
    expect(items[1].textContent).toContain('Segunda conversación')
    expect(items[1]).not.toHaveClass('is-active')
  })

  it('T47: con isStreaming bloquea Nuevo chat, selección y borrado', () => {
    render(<ConversationDrawer {...defaultProps} isStreamingBlocked />)

    expect(screen.getByRole('button', { name: 'Nuevo chat' })).toBeDisabled()
    expect(document.querySelector('.conversation-list-item__select:not([disabled])')).toBeNull()
    expect(screen.getByRole('button', { name: 'Eliminar Primera conversación' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Renombrar Primera conversación' })).toBeDisabled()
  })

  it('no renderiza cuando open es false', () => {
    const { container } = render(<ConversationDrawer {...defaultProps} open={false} />)
    expect(container).toBeEmptyDOMElement()
  })
})
