import {
  useRef,
  useEffect,
  useState,
  type KeyboardEvent,
  type FormEvent,
  type ClipboardEvent,
  type ChangeEvent,
} from 'react'
import { useGraphStore } from '@/stores/graphStore'
import { isApiKeyConfigured, isImageGenConfigured } from '@/lib/llm/config'
import { validateImageFile, canAddMoreImages } from '@/lib/images/validation'
import { fileToMessageImage } from '@/lib/images/dataUrl'
import { insertImgToken } from '@/lib/images/tokens'
import type { MessageImage } from '@/types/graph'
import { DraftImageStrip } from './DraftImageStrip'
import { ChatModeSelector } from './ChatModeSelector'

interface MessageInputProps {
  onSend: (content: string, images?: MessageImage[]) => void
}

export function MessageInput({ onSend }: MessageInputProps) {
  const draftInput = useGraphStore((s) => s.draftInput)
  const draftImages = useGraphStore((s) => s.draftImages)
  const setDraftInput = useGraphStore((s) => s.setDraftInput)
  const addDraftImages = useGraphStore((s) => s.addDraftImages)
  const removeDraftImage = useGraphStore((s) => s.removeDraftImage)
  const isStreaming = useGraphStore((s) => s.isStreaming)
  const chatMode = useGraphStore((s) => s.chatMode)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const apiConfigured = isApiKeyConfigured()
  const imageMode = chatMode === 'image'
  const modeConfigured = imageMode ? isImageGenConfigured() : apiConfigured

  useEffect(() => {
    if (draftInput && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [draftInput])

  const canSend =
    modeConfigured &&
    !isStreaming &&
    (draftInput.trim().length > 0 || draftImages.length > 0)

  const insertTokenForImage = (imageId: string) => {
    const cursor = textareaRef.current?.selectionStart ?? draftInput.length
    setDraftInput(insertImgToken(draftInput, imageId, cursor))
  }

  const processFiles = async (files: FileList | File[]) => {
    setImageError(null)
    const fileArray = Array.from(files)
    if (!canAddMoreImages(draftImages.length, fileArray.length) && draftImages.length >= 5) {
      setImageError('Máximo 5 imágenes por mensaje.')
      return
    }

    const newImages: MessageImage[] = []
    for (const file of fileArray) {
      if (!canAddMoreImages(draftImages.length + newImages.length, 1)) {
        setImageError('Máximo 5 imágenes por mensaje.')
        break
      }
      const validation = validateImageFile(file)
      if (!validation.ok) {
        setImageError(validation.reason)
        continue
      }
      try {
        const img = await fileToMessageImage(file)
        newImages.push(img)
      } catch {
        setImageError('No se pudo leer la imagen.')
      }
    }

    if (newImages.length === 0) return

    addDraftImages(newImages)
    let updatedInput = draftInput
    for (const img of newImages) {
      updatedInput = insertImgToken(updatedInput, img.id)
    }
    setDraftInput(updatedInput)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSend) return
    onSend(draftInput, draftImages.length > 0 ? draftImages : undefined)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!canSend) return
      onSend(draftInput, draftImages.length > 0 ? draftImages : undefined)
    }
  }

  const handlePaste = async (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items
    if (!items) return

    const imageItems = Array.from(items).filter((item) => item.type.startsWith('image/'))
    if (imageItems.length === 0) return

    e.preventDefault()
    const blobs: File[] = []
    for (const item of imageItems) {
      const file = item.getAsFile()
      if (file) blobs.push(file)
    }
    if (blobs.length > 0) {
      await processFiles(blobs)
    }
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files?.length) {
      await processFiles(files)
    }
    e.target.value = ''
  }

  return (
    <form className="message-input" onSubmit={handleSubmit}>
      <div className="message-input-body">
        <ChatModeSelector />
        <DraftImageStrip
          images={draftImages}
          onRemove={removeDraftImage}
          onThumbnailClick={(img) => insertTokenForImage(img.id)}
        />
        <textarea
          ref={textareaRef}
          value={draftInput}
          onChange={(e) => setDraftInput(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            modeConfigured
              ? imageMode
                ? 'Describe la imagen a generar…'
                : 'Escribe un mensaje… (Enter para enviar, Shift+Enter nueva línea)'
              : 'Configura VITE_OPENAI_API_KEY en .env para chatear'
          }
          disabled={isStreaming || !modeConfigured}
          rows={3}
          aria-label="Mensaje"
        />
        {imageError && <span className="image-error">{imageError}</span>}
      </div>
      <div className="message-input-actions">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          hidden
          onChange={handleFileChange}
          aria-hidden
        />
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isStreaming || !modeConfigured || draftImages.length >= 5}
          onClick={() => fileInputRef.current?.click()}
          title="Adjuntar imágenes"
          aria-label="Adjuntar imágenes"
        >
          📎
        </button>
        <button type="submit" className="btn btn-primary" disabled={!canSend}>
          {isStreaming ? 'Generando…' : imageMode ? 'Generar' : 'Enviar'}
        </button>
      </div>
    </form>
  )
}
