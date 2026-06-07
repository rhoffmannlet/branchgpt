import type { MessageImage } from '@/types/graph'
import { ImageThumbnail } from './ImageThumbnail'

interface DraftImageStripProps {
  images: MessageImage[]
  onRemove: (id: string) => void
  onThumbnailClick: (image: MessageImage) => void
}

export function DraftImageStrip({ images, onRemove, onThumbnailClick }: DraftImageStripProps) {
  if (images.length === 0) return null

  return (
    <div className="draft-image-strip" aria-label="Imágenes adjuntas">
      {images.map((img) => (
        <ImageThumbnail
          key={img.id}
          image={img}
          onClick={() => onThumbnailClick(img)}
          onRemove={() => onRemove(img.id)}
        />
      ))}
    </div>
  )
}
