import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { PanelLayoutToggle } from './PanelLayoutToggle'
import { useUiStore } from '@/stores/uiStore'

describe('PanelLayoutToggle (T9)', () => {
  beforeEach(() => {
    localStorage.clear()
    useUiStore.setState({ panelLayout: 'split', graphPanelWidth: 45 })
  })

  it('botón activo tiene aria-pressed true', () => {
    render(<PanelLayoutToggle />)
    expect(screen.getByRole('button', { name: 'Dividido' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Solo grafo' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Solo chat' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('clic invoca setPanelLayout', () => {
    const spy = vi.spyOn(useUiStore.getState(), 'setPanelLayout')
    render(<PanelLayoutToggle />)
    fireEvent.click(screen.getByRole('button', { name: 'Solo chat' }))
    expect(spy).toHaveBeenCalledWith('chat-only')
  })
})
