import { forwardRef } from 'react'
import { useActiveNode } from '@/hooks/useActiveNode'
import { useGraphStore } from '@/stores/graphStore'
import { buildDisplayMessages } from '@/lib/graph/context'
import { canDeleteMessage } from '@/lib/graph/integrity'
import { MessageBubble } from './MessageBubble'

interface MessageListProps {
  isStreaming: boolean
}

export const MessageList = forwardRef<HTMLDivElement, MessageListProps>(function MessageList(
  { isStreaming },
  ref,
) {
  const activeNode = useActiveNode()
  const nodesById = useGraphStore((s) => s.nodesById)
  const deleteMessage = useGraphStore((s) => s.deleteMessage)

  if (!activeNode) {
    return (
      <div ref={ref} className="message-list empty">
        Selecciona un nodo en el grafo
      </div>
    )
  }

  const messages = buildDisplayMessages(nodesById, activeNode.id)
  const lastOwnMessage = activeNode.messages.filter((m) => m.role !== 'system').at(-1)

  if (messages.length === 0) {
    return (
      <div ref={ref} className="message-list empty">
        <p>Sin mensajes en esta rama.</p>
        <p className="hint">Escribe abajo o selecciona texto en otra rama para bifurcar.</p>
      </div>
    )
  }

  return (
    <div ref={ref} className="message-list">
      {messages.map((msg, idx) => {
        const isLast = idx === messages.length - 1
        const streamingThis =
          isStreaming &&
          isLast &&
          msg.role === 'assistant' &&
          msg.nodeId === activeNode.id &&
          msg.messageId === lastOwnMessage?.id
        const canDel = canDeleteMessage(nodesById, msg.nodeId, msg.messageId)

        return (
          <MessageBubble
            key={`${msg.nodeId}:${msg.messageId}`}
            messageId={msg.messageId}
            nodeId={msg.nodeId}
            role={msg.role}
            content={msg.content}
            images={msg.images}
            isStreaming={streamingThis}
            canDelete={canDel}
            onDelete={() => deleteMessage(msg.nodeId, msg.messageId)}
          />
        )
      })}
    </div>
  )
})
