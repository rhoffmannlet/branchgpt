import type { ConversationMeta } from '@/lib/persistence/repository'
import { ConversationListItem } from './ConversationListItem'

interface ConversationDrawerProps {
  open: boolean
  conversations: ConversationMeta[]
  activeId: string | null
  isStreamingBlocked: boolean
  onClose: () => void
  onNewChat: () => void
  onSelect: (id: string) => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
}

export function ConversationDrawer({
  open,
  conversations,
  activeId,
  isStreamingBlocked,
  onClose,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
}: ConversationDrawerProps) {
  if (!open) return null

  return (
    <div className="conversation-drawer-root" role="presentation">
      <button
        type="button"
        className="conversation-drawer-overlay"
        aria-label="Cerrar historial"
        onClick={onClose}
      />
      <aside
        className="conversation-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Historial de conversaciones"
      >
        <header className="conversation-drawer__header">
          <h2>Conversaciones</h2>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Cerrar"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="conversation-drawer__actions">
          <button
            type="button"
            className="btn btn-primary conversation-drawer__new"
            disabled={isStreamingBlocked}
            onClick={onNewChat}
            title={
              isStreamingBlocked
                ? 'Espera a que termine la generación'
                : 'Iniciar un grafo independiente (no confundir con Nueva rama)'
            }
          >
            Nuevo chat
          </button>
          <p className="conversation-drawer__hint">
            «Nuevo chat» crea una conversación independiente. «Nueva rama» bifurca dentro del
            grafo actual.
          </p>
        </div>

        <ul className="conversation-drawer__list">
          {conversations.length === 0 ? (
            <li className="conversation-drawer__empty">Sin conversaciones guardadas</li>
          ) : (
            conversations.map((conv) => (
              <ConversationListItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeId}
                disabled={isStreamingBlocked}
                onSelect={onSelect}
                onRename={onRename}
                onDelete={onDelete}
              />
            ))
          )}
        </ul>
      </aside>
    </div>
  )
}
