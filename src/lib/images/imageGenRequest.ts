import { buildDisplayMessages, type DisplayMessage } from '@/lib/graph/context'
import type { GraphNode, MessageImage } from '@/types/graph'
import { stripImgTokensForDisplay } from './tokens'

export const MAX_IMAGE_GEN_REFS = 16
export const MAX_IMAGE_GEN_PROMPT_CHARS = 32_000

const FINAL_INSTRUCTION_BLOCK =
  '---\nGenerate or edit the image according to the user\'s latest request above.'

export interface ImageGenRequest {
  prompt: string
  referenceImages: MessageImage[]
  endpoint: 'generations' | 'edits'
  promptTruncated: boolean
}

function imageKey(img: MessageImage): string {
  return img.id
}

export function collectReferenceImages(display: DisplayMessage[]): MessageImage[] {
  const refs: MessageImage[] = []
  const seen = new Set<string>()

  const addImage = (img: MessageImage) => {
    const key = imageKey(img)
    if (seen.has(key) || refs.length >= MAX_IMAGE_GEN_REFS) return
    seen.add(key)
    refs.push(img)
  }

  const lastUser = [...display].reverse().find((m) => m.role === 'user')
  if (lastUser?.images?.length) {
    for (const img of lastUser.images) {
      addImage(img)
    }
  }

  for (let i = display.length - 1; i >= 0; i--) {
    const msg = display[i]
    if (!msg.images?.length) continue
    for (const img of msg.images) {
      addImage(img)
    }
  }

  if (refs.length === 0) {
    for (let i = display.length - 1; i >= 0; i--) {
      const msg = display[i]
      if (msg.role === 'assistant' && msg.images?.length) {
        addImage(msg.images[msg.images.length - 1])
        break
      }
    }
  }

  return refs
}

function refIndexMap(referenceImages: MessageImage[]): Map<string, number> {
  const map = new Map<string, number>()
  referenceImages.forEach((img, i) => map.set(imageKey(img), i + 1))
  return map
}

export function serializeDisplayTurn(
  msg: DisplayMessage,
  refMap: Map<string, number>,
): string {
  const prefix = msg.role === 'user' ? 'User:' : 'Assistant:'
  const text =
    msg.role === 'user' ? stripImgTokensForDisplay(msg.content) : msg.content.trim()
  const lines: string[] = []

  if (text) {
    lines.push(`${prefix} ${text}`)
  } else if (!msg.images?.length) {
    lines.push(`${prefix}`)
  }

  if (msg.images?.length) {
    for (const img of msg.images) {
      const n = refMap.get(imageKey(img))
      if (n === undefined) continue
      const annotation =
        msg.role === 'user'
          ? `[reference image #${n}]`
          : `[generated image #${n}]`
      if (lines.length === 0 || !text) {
        lines.push(`${prefix} ${annotation}`)
      } else {
        lines.push(annotation)
      }
    }
  }

  return lines.join('\n')
}

export function truncatePrompt(
  turnLines: string[],
  maxChars: number,
): { lines: string[]; truncated: boolean } {
  const finalBlock = FINAL_INSTRUCTION_BLOCK
  const minChars = finalBlock.length + 1

  if (minChars > maxChars) {
    return { lines: [finalBlock.slice(0, maxChars)], truncated: true }
  }

  let truncated = false
  let lines = [...turnLines]

  const buildPrompt = (ls: string[]) => [...ls, finalBlock].join('\n')

  while (lines.length > 0 && buildPrompt(lines).length > maxChars) {
    lines.shift()
    truncated = true
  }

  if (lines.length === 0) {
    return { lines: [], truncated: true }
  }

  return { lines, truncated }
}

export function buildImageGenRequest(
  nodesById: Record<string, GraphNode>,
  nodeId: string,
): ImageGenRequest {
  const display = buildDisplayMessages(nodesById, nodeId)
  const referenceImages = collectReferenceImages(display)
  const refMap = refIndexMap(referenceImages)

  const turnLines = display.map((msg) => serializeDisplayTurn(msg, refMap))
  const { lines, truncated } = truncatePrompt(turnLines, MAX_IMAGE_GEN_PROMPT_CHARS)
  const prompt = [...lines, FINAL_INSTRUCTION_BLOCK].join('\n')

  return {
    prompt,
    referenceImages,
    endpoint: referenceImages.length === 0 ? 'generations' : 'edits',
    promptTruncated: truncated,
  }
}
