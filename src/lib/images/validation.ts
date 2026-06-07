export const MAX_IMAGES_PER_MESSAGE = 5
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number]

export function validateImageFile(
  file: File,
): { ok: true } | { ok: false; reason: string } {
  if (!ALLOWED_IMAGE_MIMES.includes(file.type as AllowedImageMime)) {
    return {
      ok: false,
      reason: `Formato no admitido (${file.type || 'desconocido'}). Usa JPEG, PNG, WebP o GIF.`,
    }
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      reason: `La imagen supera el límite de 5 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    }
  }
  return { ok: true }
}

export function canAddMoreImages(currentCount: number, adding: number): boolean {
  return currentCount + adding <= MAX_IMAGES_PER_MESSAGE
}

export function validateClipboardImage(
  item: DataTransferItem,
): { ok: true } | { ok: false; reason: string } {
  if (item.kind !== 'file' || !item.type.startsWith('image/')) {
    return { ok: false, reason: 'El portapapeles no contiene una imagen válida.' }
  }
  if (!ALLOWED_IMAGE_MIMES.includes(item.type as AllowedImageMime)) {
    return {
      ok: false,
      reason: `Formato no admitido (${item.type}). Usa JPEG, PNG, WebP o GIF.`,
    }
  }
  return { ok: true }
}
