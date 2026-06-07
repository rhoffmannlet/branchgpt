import { useCallback, useRef, useState } from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { useUiStore } from '@/stores/uiStore'
import { useActiveNode } from '@/hooks/useActiveNode'
import { useLlmChat } from '@/hooks/useLlmChat'
import { useImageGen } from '@/hooks/useImageGen'
import { useTextSelection } from '@/hooks/useTextSelection'
import { MessageList } from './MessageList'
import { MessageInput } from './MessageInput'
import { BranchToolbar } from './BranchToolbar'
import { ContextDebugModal } from './ContextDebugModal'

export function ChatPanel() {
  const activeNode = useActiveNode()
  const isStreaming = useGraphStore((s) => s.isStreaming)
  const chatMode = useGraphStore((s) => s.chatMode)
  const createBranch = useGraphStore((s) => s.createBranch)
  const activeNodeId = useGraphStore((s) => s.activeNodeId)
  const nodesById = useGraphStore((s) => s.nodesById)
  const { sendMessage } = useLlmChat()
  const { sendImageRequest } = useImageGen()
  const messageListRef = useRef<HTMLDivElement>(null)
  const { selection, clearSelection } = useTextSelection(messageListRef)
  const [contextDebugOpen, setContextDebugOpen] = useState(false)
  const panelLayout = useUiStore((s) => s.panelLayout)
  const setPanelLayout = useUiStore((s) => s.setPanelLayout)

  const handleCreateBranch = useCallback(() => {
    if (!selection) return
    createBranch(selection.nodeId, {
      messageId: selection.messageId,
      startOffset: selection.startOffset,
      endOffset: selection.endOffset,
      selectedText: selection.selectedText,
    })
    clearSelection()
  }, [selection, createBranch, clearSelection])

  return (
    <div className="chat-panel">
      <header className="chat-header">
        <h2>{activeNode?.title ?? 'Chat'}</h2>
        <div className="chat-header-actions">
          {panelLayout === 'chat-only' && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPanelLayout('split')}
              aria-label="Ver grafo y restaurar vista dividida"
            >
              Ver grafo
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setContextDebugOpen(true)}
            title="Ver el contexto que se enviaría al LLM"
          >
            Ver contexto
          </button>
        </div>
      </header>
      <ContextDebugModal
        open={contextDebugOpen}
        nodesById={nodesById}
        activeNodeId={activeNodeId}
        onClose={() => setContextDebugOpen(false)}
      />
      <MessageList ref={messageListRef} isStreaming={isStreaming} />
      <BranchToolbar selection={selection} onCreateBranch={handleCreateBranch} />
      <MessageInput
        onSend={chatMode === 'image' ? sendImageRequest : sendMessage}
      />
    </div>
  )
}
