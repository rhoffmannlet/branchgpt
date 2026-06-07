import type { MessageImage } from '@/types/graph'
import type { LlmContentPart } from '@/types/llm'
import { parseImgTokenIds } from './tokens'

function imagePart(img: MessageImage): LlmContentPart {
  return {
    type: 'image_url',
    image_url: { url: img.dataUrl, detail: 'auto' },
  }
}

export function buildUserContentParts(
  content: string,
  images: MessageImage[],
): string | LlmContentPart[] {
  if (!images.length) {
    return content
  }

  const imagesById = new Map(images.map((img) => [img.id, img]))
  const tokenIds = parseImgTokenIds(content)

  if (tokenIds.length === 0) {
    const parts: LlmContentPart[] = []
    if (content.trim()) {
      parts.push({ type: 'text', text: content })
    }
    for (const img of images) {
      parts.push(imagePart(img))
    }
    return parts
  }

  const parts: LlmContentPart[] = []
  const re = /@img:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = re.exec(content)) !== null) {
    const textBefore = content.slice(lastIndex, match.index)
    if (textBefore) {
      parts.push({ type: 'text', text: textBefore })
    }
    const img = imagesById.get(match[1])
    if (img) {
      parts.push(imagePart(img))
    }
    lastIndex = match.index + match[0].length
  }

  const textAfter = content.slice(lastIndex)
  if (textAfter) {
    parts.push({ type: 'text', text: textAfter })
  }

  return parts.length > 0 ? parts : [{ type: 'text', text: content }]
}
