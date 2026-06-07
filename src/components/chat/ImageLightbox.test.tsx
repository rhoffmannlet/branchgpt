import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImageLightbox } from './ImageLightbox'
import { makeMessageImage } from '@/test/fixtures/graph'

describe('ImageLightbox (T25)', () => {
  it('clic overlay y tecla ESC invocan onClose', () => {
    const onClose = vi.fn()
    const image = makeMessageImage('22222222-2222-2222-2222-222222222222', 'big.png')

    render(<ImageLightbox image={image} onClose={onClose} />)

    fireEvent.click(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledTimes(1)

    onClose.mockClear()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
