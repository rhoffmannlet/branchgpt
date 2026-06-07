import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MessageBubble } from './MessageBubble'
import { makeMessageImage } from '@/test/fixtures/graph'

vi.mock('@/stores/graphStore', () => ({
  useGraphStore: (selector: (s: { nodesById: Record<string, unknown> }) => unknown) =>
    selector({ nodesById: {} }),
}))

vi.mock('@/stores/selectors', () => ({
  isMessageAnchor: () => false,
}))

describe('MessageBubble (T13)', () => {
  it('renderiza markdown básico: negrita y lista', () => {
    const content = '**negrita** y lista:\n\n- item uno\n- item dos'

    render(
      <MessageBubble
        messageId="m1"
        nodeId="n1"
        role="assistant"
        content={content}
      />,
    )

    const strong = screen.getByText('negrita')
    expect(strong.tagName).toBe('STRONG')

    expect(screen.getByText('item uno')).toBeInTheDocument()
    expect(screen.getByText('item dos')).toBeInTheDocument()
  })

  it('renderiza miniaturas y oculta tokens @img en DOM (T24)', () => {
    const img = makeMessageImage('11111111-1111-1111-1111-111111111111', 'shot.png')
    const token = `@img:${img.id}`
    const { container } = render(
      <MessageBubble
        messageId="m2"
        nodeId="n1"
        role="user"
        content={`mira ${token} aquí`}
        images={[img]}
      />,
    )

    expect(screen.getByAltText('shot.png')).toBeInTheDocument()
    expect(container.textContent).not.toContain(token)
    expect(screen.getByText(/mira/)).toBeInTheDocument()
  })

  it('T28: assistant con images renderiza miniaturas', () => {
    const img = makeMessageImage('asst-thumb', 'generated.png')
    render(
      <MessageBubble
        messageId="a1"
        nodeId="n1"
        role="assistant"
        content="Imagen generada"
        images={[img]}
      />,
    )

    expect(screen.getByAltText('generated.png')).toBeInTheDocument()
  })

  it('T29: clic miniatura assistant abre lightbox', () => {
    const img = makeMessageImage('asst-lb', 'zoom.png')
    render(
      <MessageBubble
        messageId="a2"
        nodeId="n1"
        role="assistant"
        content="Imagen generada"
        images={[img]}
      />,
    )

    fireEvent.click(screen.getByAltText('zoom.png'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
