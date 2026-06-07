import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useUiStore } from '@/stores/uiStore'
import { AppLayout } from './AppLayout'
import type { UseConversationSessionResult } from '@/hooks/useConversationSession'

const mockSession: UseConversationSessionResult = {
  activeId: 'test-id',
  activeTitle: 'Test conversación',
  conversations: [],
  isBootstrapping: false,
  isStreamingBlocked: false,
  createNewChat: vi.fn(),
  switchConversation: vi.fn(),
  deleteConversation: vi.fn(),
  renameConversation: vi.fn(),
  importReplaceActive: vi.fn(),
  importAsNew: vi.fn(),
  refreshList: vi.fn(),
}

vi.mock('@/stores/graphStore', () => ({
  useGraphStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      getConversationState: () => ({}),
    }),
}))

vi.mock('@/lib/persistence/exportImport', () => ({
  exportConversation: vi.fn(),
  readFileAsText: vi.fn(),
  parseImportFile: vi.fn(),
}))

vi.mock('./ApiKeyBanner', () => ({
  ApiKeyBanner: () => <div data-testid="api-key-banner" />,
}))

vi.mock('./ConversationDrawer', () => ({
  ConversationDrawer: () => null,
}))

vi.mock('@/components/graph/GraphPanel', async () => {
  const { useUiStore: uiStore } = await import('@/stores/uiStore')
  return {
    GraphPanel: function GraphPanelMock() {
      const panelLayout = uiStore((s) => s.panelLayout)
      const setPanelLayout = uiStore((s) => s.setPanelLayout)
      return (
        <div data-testid="graph-panel">
          {panelLayout === 'graph-only' && (
            <button type="button" onClick={() => setPanelLayout('split')}>
              Ver chat
            </button>
          )}
        </div>
      )
    },
  }
})

vi.mock('@/components/chat/ChatPanel', async () => {
  const { useUiStore: uiStore } = await import('@/stores/uiStore')
  return {
    ChatPanel: function ChatPanelMock() {
      const panelLayout = uiStore((s) => s.panelLayout)
      const setPanelLayout = uiStore((s) => s.setPanelLayout)
      return (
        <div data-testid="chat-panel">
          {panelLayout === 'chat-only' && (
            <button type="button" onClick={() => setPanelLayout('split')}>
              Ver grafo
            </button>
          )}
        </div>
      )
    },
  }
})

describe('AppLayout panel modes (T6–T8, T10–T11)', () => {
  beforeEach(() => {
    localStorage.clear()
    useUiStore.setState({ panelLayout: 'split', graphPanelWidth: 45 })
  })

  it('split: ambos paneles y resize handle presentes', () => {
    const { container } = render(<AppLayout session={mockSession} />)
    expect(screen.getByTestId('graph-panel')).toBeInTheDocument()
    expect(screen.getByTestId('chat-panel')).toBeInTheDocument()
    expect(container.querySelector('.resize-handle')).toBeInTheDocument()
  })

  it('chat-only: sin graph-panel, con chat-panel, sin resize handle', () => {
    useUiStore.setState({ panelLayout: 'chat-only' })
    const { container } = render(<AppLayout session={mockSession} />)
    expect(screen.queryByTestId('graph-panel')).not.toBeInTheDocument()
    expect(screen.getByTestId('chat-panel')).toBeInTheDocument()
    expect(container.querySelector('.resize-handle')).not.toBeInTheDocument()
  })

  it('graph-only: sin chat-panel, con graph-panel, sin resize handle', () => {
    useUiStore.setState({ panelLayout: 'graph-only' })
    const { container } = render(<AppLayout session={mockSession} />)
    expect(screen.getByTestId('graph-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('chat-panel')).not.toBeInTheDocument()
    expect(container.querySelector('.resize-handle')).not.toBeInTheDocument()
  })

  it('CTA Ver grafo en chat-only restaura split', () => {
    useUiStore.setState({ panelLayout: 'chat-only' })
    render(<AppLayout session={mockSession} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver grafo' }))
    expect(useUiStore.getState().panelLayout).toBe('split')
  })

  it('CTA Ver chat en graph-only restaura split', () => {
    useUiStore.setState({ panelLayout: 'graph-only' })
    render(<AppLayout session={mockSession} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver chat' }))
    expect(useUiStore.getState().panelLayout).toBe('split')
  })
})
