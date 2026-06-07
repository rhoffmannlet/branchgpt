import { useState } from 'react'
import { MarkdownRenderer } from '@/components/common/MarkdownRenderer'
import { useGraphStore } from '@/stores/graphStore'
import { isMessageAnchor } from '@/stores/selectors'
import { stripImgTokensForDisplay } from '@/lib/images/tokens'
import type { MessageImage } from '@/types/graph'
import { ImageThumbnail } from './ImageThumbnail'
import { ImageLightbox } from './ImageLightbox'

interface MessageBubbleProps {
  messageId: string
  nodeId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: MessageImage[]
  isStreaming?: boolean
  onDelete?: () => void
  canDelete?: boolean
}

export function MessageBubble({
  messageId,
  nodeId,
  role,
  content,
  images,
  isStreaming,
  onDelete,
  canDelete,
}: MessageBubbleProps) {
  const nodesById = useGraphStore((s) => s.nodesById)
  const isAnchor = isMessageAnchor(nodesById, nodeId, messageId)
  const [lightboxImage, setLightboxImage] = useState<MessageImage | null>(null)

  if (role === 'system') return null

  const displayContent = role === 'user' ? stripImgTokensForDisplay(content) : content
  const messageImages = images

  return (
    <div className={`message-bubble ${role} ${isAnchor ? 'anchor' : ''}`}>
      <div className="message-header">
        <span className="message-role">{role === 'user' ? 'Tú' : 'Asistente'}</span>
        {isAnchor && <span className="anchor-badge">Ancla de rama</span>}
        {canDelete && onDelete && (
          <button type="button" className="btn-icon" onClick={onDelete} title="Borrar turno">
            ×
          </button>
        )}
      </div>
      <div className="message-content" data-message-id={messageId} data-node-id={nodeId}>
        {displayContent ? (
          <MarkdownRenderer content={displayContent} />
        ) : isStreaming ? (
          <span className="streaming-cursor">▋</span>
        ) : null}
      </div>
      {messageImages && messageImages.length > 0 && (
        <div className="message-images" aria-label="Imágenes adjuntas">
          {messageImages.map((img) => (
            <ImageThumbnail
              key={img.id}
              image={img}
              readonly
              onClick={() => setLightboxImage(img)}
            />
          ))}
        </div>
      )}
      {lightboxImage && (
        <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
      )}
    </div>
  )
}
