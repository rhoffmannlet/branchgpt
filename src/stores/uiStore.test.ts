import { describe, it, expect, beforeEach } from 'vitest'
import { useUiStore } from './uiStore'

describe('uiStore panelLayout (T1–T5)', () => {
  beforeEach(() => {
    localStorage.clear()
    useUiStore.setState({ panelLayout: 'split', graphPanelWidth: 45 })
  })

  it('estado inicial: panelLayout split y graphPanelWidth 45', () => {
    expect(useUiStore.getState().panelLayout).toBe('split')
    expect(useUiStore.getState().graphPanelWidth).toBe(45)
  })

  it('setPanelLayout chat-only no altera graphPanelWidth', () => {
    useUiStore.setState({ graphPanelWidth: 55 })
    useUiStore.getState().setPanelLayout('chat-only')
    expect(useUiStore.getState().panelLayout).toBe('chat-only')
    expect(useUiStore.getState().graphPanelWidth).toBe(55)
  })

  it('setPanelLayout graph-only y vuelta a split conserva graphPanelWidth', () => {
    useUiStore.setState({ graphPanelWidth: 62 })
    useUiStore.getState().setPanelLayout('graph-only')
    useUiStore.getState().setPanelLayout('split')
    expect(useUiStore.getState().panelLayout).toBe('split')
    expect(useUiStore.getState().graphPanelWidth).toBe(62)
  })

  it('setPanelLayout persiste en localStorage', () => {
    useUiStore.getState().setPanelLayout('graph-only')
    const raw = localStorage.getItem('branchgpt-ui')
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!) as { state: { panelLayout: string } }
    expect(parsed.state.panelLayout).toBe('graph-only')
  })

  it('rehidratación legacy sin panelLayout usa split y conserva width', async () => {
    localStorage.setItem(
      'branchgpt-ui',
      JSON.stringify({ state: { graphPanelWidth: 60 }, version: 0 }),
    )
    await useUiStore.persist.rehydrate()
    expect(useUiStore.getState().panelLayout).toBe('split')
    expect(useUiStore.getState().graphPanelWidth).toBe(60)
  })
})
