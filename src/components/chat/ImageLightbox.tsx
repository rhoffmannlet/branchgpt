import { useEffect } from 'react'
import type { MessageImage } from '@/types/graph'

interface ImageLightboxProps {
  image: MessageImage
  onClose: () => void
}

export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="dialog-overlay image-lightbox-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista ampliada: ${image.name}`}
      onClick={onClose}
    >
      <div className="image-lightbox-content" onClick={(e) => e.stopPropagation()}>
        <img src={image.dataUrl} alt={image.name} />
        <p className="image-lightbox-caption">{image.name}</p>
      </div>
    </div>
  )
}
