import { generateId } from '@/lib/utils/id'
import type { MessageImage } from '@/types/graph'

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('Error al leer archivo'))
    reader.readAsDataURL(file)
  })
}

export async function fileToMessageImage(file: File): Promise<MessageImage> {
  const dataUrl = await fileToDataUrl(file)
  return {
    id: generateId(),
    name: file.name || 'image.png',
    dataUrl,
  }
}

export async function blobToMessageImage(blob: Blob, name = 'paste.png'): Promise<MessageImage> {
  const dataUrl = await fileToDataUrl(new File([blob], name, { type: blob.type }))
  return {
    id: generateId(),
    name,
    dataUrl,
  }
}

export function b64JsonToDataUrl(b64: string, mime = 'image/png'): string {
  return `data:${mime};base64,${b64}`
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl)
  if (!match) {
    throw new Error('dataUrl inválido')
  }
  const mime = match[1]
  const binary = atob(match[2])
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export function gifToPngBlob(blob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('No se pudo crear contexto canvas para convertir GIF'))
        return
      }
      ctx.drawImage(img, 0, 0)
      canvas.toBlob(
        (png) => {
          if (png) resolve(png)
          else reject(new Error('No se pudo convertir GIF a PNG'))
        },
        'image/png',
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo cargar GIF para conversión'))
    }
    img.src = url
  })
}
