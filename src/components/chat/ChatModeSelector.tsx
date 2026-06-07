import { useGraphStore, type ChatInputMode } from '@/stores/graphStore'

const MODES: { id: ChatInputMode; label: string }[] = [
  { id: 'chat', label: 'Chat' },
  { id: 'image', label: 'Crear imagen' },
]

export function ChatModeSelector() {
  const chatMode = useGraphStore((s) => s.chatMode)
  const setChatMode = useGraphStore((s) => s.setChatMode)

  return (
    <div className="chat-mode-selector" role="group" aria-label="Modo de envío">
      {MODES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={`chat-mode-btn ${chatMode === id ? 'chat-mode-active' : ''}`}
          aria-pressed={chatMode === id}
          onClick={() => setChatMode(id)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
