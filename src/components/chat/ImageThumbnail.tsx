import type { MessageImage } from '@/types/graph'

interface ImageThumbnailProps {
  image: MessageImage
  onClick?: () => void
  onRemove?: () => void
  readonly?: boolean
}

export function ImageThumbnail({ image, onClick, onRemove, readonly }: ImageThumbnailProps) {
  return (
    <div className="image-thumbnail">
      <button
        type="button"
        className="image-thumbnail-btn"
        onClick={onClick}
        title={image.name}
        aria-label={`Imagen: ${image.name}`}
      >
        <img src={image.dataUrl} alt={image.name} />
      </button>
      {!readonly && onRemove && (
        <button
          type="button"
          className="image-thumbnail-remove"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          aria-label={`Quitar ${image.name}`}
          title="Quitar imagen"
        >
          ×
        </button>
      )}
    </div>
  )
}
